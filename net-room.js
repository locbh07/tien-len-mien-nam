/* ==========================================================================
   Tiến Lên Miền Nam — Zero-Dependency Real-Time Online Room Transport
   Dual WSS MQTT Mesh (EMQX + HiveMQ) + BroadcastChannel Instant Local Sync
   Works across 5G / 4G / Wi-Fi devices directly from static GitHub Pages!
   ========================================================================== */

(function () {
  'use strict';

  const WSS_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function encodeVarLen(len) {
    const out = [];
    do {
      let digit = len % 128;
      len = Math.floor(len / 128);
      if (len > 0) digit |= 0x80;
      out.push(digit);
    } while (len > 0);
    return out;
  }

  function encodeMqttStr(str) {
    const bytes = encoder.encode(str);
    const out = new Uint8Array(2 + bytes.length);
    out[0] = (bytes.length >> 8) & 0xff;
    out[1] = bytes.length & 0xff;
    out.set(bytes, 2);
    return out;
  }

  function concatBytes(arrays) {
    let total = 0;
    for (const a of arrays) total += a.length;
    const res = new Uint8Array(total);
    let offset = 0;
    for (const a of arrays) {
      res.set(a, offset);
      offset += a.length;
    }
    return res;
  }

  function buildConnectPacket(clientId) {
    const proto = encodeMqttStr('MQTT');
    const vh = concatBytes([proto, new Uint8Array([0x04, 0x02, 0x00, 30])]);
    const pl = encodeMqttStr(clientId);
    const rem = encodeVarLen(vh.length + pl.length);
    return concatBytes([new Uint8Array([0x10, ...rem]), vh, pl]);
  }

  function buildSubscribePacket(packetId, topic) {
    const vh = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
    const pl = concatBytes([encodeMqttStr(topic), new Uint8Array([0x00])]);
    const rem = encodeVarLen(vh.length + pl.length);
    return concatBytes([new Uint8Array([0x82, ...rem]), vh, pl]);
  }

  function buildPublishPacket(topic, jsonStr) {
    const th = encodeMqttStr(topic);
    const pl = encoder.encode(jsonStr);
    const rem = encodeVarLen(th.length + pl.length);
    return concatBytes([new Uint8Array([0x30, ...rem]), th, pl]);
  }

  class MqttWsLink {
    constructor(url, clientId, onPacket, onStateChange) {
      this.url = url;
      this.clientId = clientId;
      this.onPacket = onPacket;
      this.onStateChange = onStateChange;
      this.ws = null;
      this.ready = false;
      this.closedByUser = false;
      this.topics = new Set();
      this.pktId = 1;
      this.pingTimer = null;
      this.reconnectTimer = null;
      this.outQueue = [];
    }

    connect() {
      if (this.closedByUser) return;
      clearTimeout(this.reconnectTimer);
      try {
        this.ws = new WebSocket(this.url, 'mqtt');
        this.ws.binaryType = 'arraybuffer';
      } catch (_e) {
        this.scheduleReconnect();
        return;
      }

      this.ws.onopen = () => {
        if (this.closedByUser) return;
        try {
          this.ws.send(buildConnectPacket(this.clientId));
        } catch (_e) {}
      };

      this.ws.onmessage = (ev) => {
        this.parseFrames(new Uint8Array(ev.data));
      };

      this.ws.onerror = () => {};

      this.ws.onclose = () => {
        const wasReady = this.ready;
        this.ready = false;
        clearInterval(this.pingTimer);
        if (wasReady) this.onStateChange();
        if (!this.closedByUser) this.scheduleReconnect();
      };
    }

    scheduleReconnect() {
      if (this.closedByUser) return;
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => this.connect(), 1800);
    }

    parseFrames(buf) {
      let pos = 0;
      while (pos < buf.length) {
        const header = buf[pos];
        const type = header >> 4;
        const flags = header & 0x0f;
        pos += 1;

        let mult = 1;
        let remLen = 0;
        let validLen = true;
        while (true) {
          if (pos >= buf.length) {
            validLen = false;
            break;
          }
          const b = buf[pos++];
          remLen += (b & 127) * mult;
          mult *= 128;
          if ((b & 128) === 0) break;
        }
        if (!validLen || pos + remLen > buf.length) break;

        const body = buf.subarray(pos, pos + remLen);
        pos += remLen;

        if (type === 2) {
          // CONNACK
          this.ready = true;
          for (const t of this.topics) {
            this.rawSend(buildSubscribePacket(this.nextPktId(), t));
          }
          while (this.outQueue.length > 0) {
            const item = this.outQueue.shift();
            this.rawSend(buildPublishPacket(item.topic, item.data));
          }
          clearInterval(this.pingTimer);
          this.pingTimer = setInterval(() => {
            this.rawSend(new Uint8Array([0xc0, 0x00]));
          }, 20000);
          this.onStateChange();
        } else if (type === 3) {
          // PUBLISH
          if (body.length < 2) continue;
          const tLen = (body[0] << 8) | body[1];
          if (2 + tLen > body.length) continue;
          const topic = decoder.decode(body.subarray(2, 2 + tLen));
          const qos = (flags >> 1) & 0x03;
          const payloadStart = 2 + tLen + (qos > 0 ? 2 : 0);
          if (payloadStart > body.length) continue;
          const jsonStr = decoder.decode(body.subarray(payloadStart));
          this.onPacket(topic, jsonStr);
        }
      }
    }

    nextPktId() {
      this.pktId = (this.pktId % 65000) + 1;
      return this.pktId;
    }

    rawSend(bytes) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try { this.ws.send(bytes); } catch (_e) {}
      }
    }

    subscribe(topic) {
      this.topics.add(topic);
      if (this.ready) {
        this.rawSend(buildSubscribePacket(this.nextPktId(), topic));
      }
    }

    publish(topic, jsonStr) {
      if (this.ready) {
        this.rawSend(buildPublishPacket(topic, jsonStr));
      } else {
        if (this.outQueue.length < 32) {
          this.outQueue.push({ topic, data: jsonStr });
        }
      }
    }

    destroy() {
      this.closedByUser = true;
      this.ready = false;
      clearInterval(this.pingTimer);
      clearTimeout(this.reconnectTimer);
      if (this.ws) {
        try { this.ws.close(); } catch (_e) {}
      }
    }
  }

  /* -------------------- High-Level Room Mesh Bus -------------------- */
  class RoomMesh {
    constructor(roomCode, playerId, handlers) {
      this.roomCode = roomCode.toUpperCase();
      this.playerId = playerId;
      this.handlers = handlers; // { onMessage(channel, msg), onStatus(connectedCount) }
      this.prefix = `tlnm_vn52_v2/${this.roomCode}`;
      this.seq = 0;
      this.seenOrder = [];
      this.seenSet = new Set();
      this.links = [];
      this.bc = null;
      this.wasConnectedOnce = false;

      // 1. Instant same-browser tab channel (great for quick multi-tab testing too)
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.bc = new BroadcastChannel(`tlnm_bc_${this.roomCode}`);
          this.bc.onmessage = (ev) => {
            if (ev.data && ev.data.topic && ev.data.raw) {
              this.handleIncoming(ev.data.topic, ev.data.raw);
            }
          };
        } catch (_e) {}
      }

      // 2. Dual Global WSS Brokers for reliable cross-network 5G/Wi-Fi play
      WSS_BROKERS.forEach((url, idx) => {
        const cid = `tlnm_${this.roomCode}_${this.playerId.slice(0, 8)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        const link = new MqttWsLink(
          url,
          cid,
          (topic, raw) => this.handleIncoming(topic, raw),
          () => this.notifyStatus()
        );
        this.links.push(link);
        link.connect();
      });
    }

    subscribeChannel(subChannel) {
      const fullTopic = `${this.prefix}/${subChannel}`;
      for (const l of this.links) l.subscribe(fullTopic);
    }

    send(subChannel, payload) {
      const fullTopic = `${this.prefix}/${subChannel}`;
      const envelope = {
        mid: `${this.playerId}_${++this.seq}_${Math.random().toString(36).slice(2, 7)}`,
        from: this.playerId,
        ts: Date.now(),
        body: payload
      };
      const raw = JSON.stringify(envelope);

      // Deduplicate own echo
      this.rememberMid(envelope.mid);

      if (this.bc) {
        try { this.bc.postMessage({ topic: fullTopic, raw }); } catch (_e) {}
      }
      for (const l of this.links) {
        l.publish(fullTopic, raw);
      }
    }

    rememberMid(mid) {
      this.seenSet.add(mid);
      this.seenOrder.push(mid);
      if (this.seenOrder.length > 450) {
        const old = this.seenOrder.shift();
        this.seenSet.delete(old);
      }
    }

    handleIncoming(topic, raw) {
      if (!topic.startsWith(this.prefix + '/')) return;
      const subChannel = topic.slice(this.prefix.length + 1);
      let env;
      try {
        env = JSON.parse(raw);
      } catch (_e) {
        return;
      }
      if (!env || !env.mid || this.seenSet.has(env.mid)) return;
      this.rememberMid(env.mid);
      if (this.handlers && this.handlers.onMessage) {
        this.handlers.onMessage(subChannel, env.body, env.from);
      }
    }

    connectedCount() {
      return this.links.filter((l) => l.ready).length;
    }

    notifyStatus() {
      const count = this.connectedCount();
      const isReconnect = this.wasConnectedOnce && count > 0;
      if (count > 0) this.wasConnectedOnce = true;
      if (this.handlers && this.handlers.onStatus) {
        this.handlers.onStatus(count, isReconnect);
      }
    }

    close() {
      if (this.bc) {
        try { this.bc.close(); } catch (_e) {}
      }
      for (const l of this.links) l.destroy();
      this.links = [];
    }
  }

  window.RoomNet = {
    createMesh(roomCode, playerId, handlers) {
      return new RoomMesh(roomCode, playerId, handlers);
    },
    generateRoomCode() {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      return code;
    }
  };
})();
