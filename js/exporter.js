"use strict";
/* ============================================================
   Export System — GIF encoder + HTML export (hand-written)
   ============================================================ */
const Exporter = (() => {
  // Simple GIF encoder (LZW compression, native implementation)
  function createGIF(frames, width, height, fps, loop) {
    const delay = Math.round(100 / fps);
    const numFrames = frames.length;
    let data = [];

    function writeByte(v) { data.push(v & 0xFF); }
    function writeShort(v) { data.push(v & 0xFF); data.push((v >> 8) & 0xFF); }
    function writeStr(s) { for (let i = 0; i < s.length; i++) data.push(s.charCodeAt(i)); }
    function writeBytes(arr) { for (let i = 0; i < arr.length; i++) data.push(arr[i]); }

    // Header
    writeStr('GIF89a');
    writeShort(width);
    writeShort(height);
    writeByte(0xF7); // GCT flag, 256 colors
    writeByte(0); // BG color index
    writeByte(0); // Pixel aspect

    // Global color table (256 entries)
    const palette = buildPalette(frames, 256);
    for (let i = 0; i < 256; i++) {
      writeByte(palette[i * 3] || 0);
      writeByte(palette[i * 3 + 1] || 0);
      writeByte(palette[i * 3 + 2] || 0);
    }

    // Netscape extension for looping
    if (loop >= 0) {
      writeByte(0x21); writeByte(0xFF); writeByte(11);
      writeStr('NETSCAPE2.0');
      writeByte(3); writeByte(1);
      writeShort(loop);
      writeByte(0);
    }

    // Frames
    for (let f = 0; f < numFrames; f++) {
      // Graphic control extension
      writeByte(0x21); writeByte(0xF9); writeByte(4);
      writeByte(0x00); // disposal method
      writeShort(delay);
      writeByte(0); // transparent color index
      writeByte(0);

      // Image descriptor
      writeByte(0x2C);
      writeShort(0); writeShort(0);
      writeShort(width); writeShort(height);

      // Local color table
      writeByte(0x87); // LCT flag, 256 colors
      const localPalette = buildPalette([frames[f]], 256);
      for (let i = 0; i < 256; i++) {
        writeByte(localPalette[i * 3] || 0);
        writeByte(localPalette[i * 3 + 1] || 0);
        writeByte(localPalette[i * 3 + 2] || 0);
      }

      // LZW compressed pixel data
      const pixels = quantizeFrame(frames[f], width, height, localPalette, 256);
      lzwEncode(8, pixels, { writeByte, writeBytes });
    }

    writeByte(0x3B); // GIF trailer
    return new Uint8Array(data);
  }

  function buildPalette(allFrames, maxColors) {
    const colorMap = {};
    for (const frame of allFrames) {
      const data = frame.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i+1], b = data[i+2];
        if (data[i+3] < 128) continue;
        const key = `${r>>3},${g>>3},${b>>3}`;
        colorMap[key] = (colorMap[key] || 0) + 1;
      }
    }
    const sorted = Object.entries(colorMap).sort((a, b) => b[1] - a[1]);
    const palette = new Uint8Array(maxColors * 3);
    for (let i = 0; i < Math.min(sorted.length, maxColors); i++) {
      const [key] = sorted[i];
      const [r, g, b] = key.split(',').map(Number);
      palette[i * 3] = r << 3;
      palette[i * 3 + 1] = g << 3;
      palette[i * 3 + 2] = b << 3;
    }
    return palette;
  }

  function quantizeFrame(frame, w, h, palette, numColors) {
    const pixels = new Uint8Array(w * h);
    const data = frame.data;
    const pColors = [];
    for (let i = 0; i < numColors; i++) {
      pColors.push([palette[i*3], palette[i*3+1], palette[i*3+2]]);
    }
    for (let i = 0; i < w * h; i++) {
      if (data[i * 4 + 3] < 128) { pixels[i] = 0; continue; }
      let best = 0, bestDist = Infinity;
      for (let c = 0; c < numColors; c++) {
        const dr = data[i*4] - pColors[c][0];
        const dg = data[i*4+1] - pColors[c][1];
        const db = data[i*4+2] - pColors[c][2];
        const d = dr*dr + dg*dg + db*db;
        if (d < bestDist) { bestDist = d; best = c; }
      }
      pixels[i] = best;
    }
    return pixels;
  }

  function lzwEncode(minCodeSize, pixels, writer) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    const codeLimit = 4096;
    let table = {};
    for (let i = 0; i < clearCode; i++) table[String.fromCharCode(i)] = i;

    let buffer = 0, bitsInBuffer = 0;
    const subBlock = [];
    writer.writeByte(minCodeSize);

    function writeCode(code) {
      buffer |= (code << bitsInBuffer);
      bitsInBuffer += codeSize;
      while (bitsInBuffer >= 8) {
        subBlock.push(buffer & 0xFF);
        buffer >>= 8;
        bitsInBuffer -= 8;
        if (subBlock.length >= 255) flushSub();
      }
    }
    function flushSub() {
      if (subBlock.length > 0) {
        writer.writeByte(subBlock.length);
        writer.writeBytes([...subBlock]);
        subBlock.length = 0;
      }
    }

    writeCode(clearCode);
    let current = String.fromCharCode(pixels[0]);
    for (let i = 1; i < pixels.length; i++) {
      const next = String.fromCharCode(pixels[i]);
      const combined = current + next;
      if (table[combined] !== undefined) {
        current = combined;
      } else {
        writeCode(table[current]);
        if (nextCode < codeLimit) {
          table[combined] = nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          writeCode(clearCode);
          table = {};
          for (let j = 0; j < clearCode; j++) table[String.fromCharCode(j)] = j;
          nextCode = eoiCode + 1;
          codeSize = minCodeSize + 1;
        }
        current = next;
      }
    }
    writeCode(table[current]);
    writeCode(eoiCode);
    if (bitsInBuffer > 0) subBlock.push(buffer & 0xFF);
    flushSub();
    writer.writeByte(0); // Block terminator
  }

  function renderFrameToCanvas(state, width, height) {
    const offscreen = document.createElement('canvas');
    offscreen.width = width; offscreen.height = height;
    const ctx2 = offscreen.getContext('2d');
    // Draw background
    ctx2.fillStyle = '#050712';
    ctx2.fillRect(0, 0, width, height);
    // Draw elements
    if (state.elements) {
      for (const el of state.elements) {
        if (el.hidden) continue;
        ctx2.save();
        ctx2.translate(el.x, el.y);
        ctx2.rotate(Utils.deg2rad(el.rotation || 0));
        ctx2.globalAlpha = el.opacity;
        ctx2.fillStyle = el.fill || '#6366F1';
        const hw = el.width / 2, hh = el.height / 2;
        if (el.type === 'rect') {
          ctx2.fillRect(-hw, -hh, el.width, el.height);
        } else if (el.type === 'circle') {
          ctx2.beginPath();
          ctx2.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
          ctx2.fill();
        } else if (el.type === 'star') {
          ctx2.beginPath();
          for (let i = 0; i < 10; i++) {
            const ang = (Math.PI * 2 * i) / 10 - Math.PI / 2;
            const rad2 = i % 2 === 0 ? Math.min(hw, hh) : Math.min(hw, hh) * 0.4;
            ctx2[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(ang) * rad2, Math.sin(ang) * rad2);
          }
          ctx2.closePath();
          ctx2.fill();
        } else if (el.type === 'text') {
          ctx2.font = `${el.fontSize || 24}px ${el.fontFamily || 'sans-serif'}`;
          ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
          ctx2.fillText(el.text || 'Text', 0, 0);
        }
        ctx2.restore();
      }
    }
    return ctx2.getImageData(0, 0, width, height);
  }

  return {
    async exportGIF(state, opts = {}) {
      const width = opts.width || 800;
      const height = opts.height || 600;
      const fps = opts.fps || 15;
      const duration = opts.duration || 3000;
      const loop = opts.loop !== undefined ? opts.loop : 0;
      const frameCount = Math.ceil(duration / (1000 / fps));
      const frames = [];
      for (let f = 0; f < frameCount; f++) {
        frames.push(renderFrameToCanvas(state, width, height));
      }
      const gif = createGIF(frames, width, height, fps, loop);
      return gif;
    },
    exportHTML(state) {
      const stateJSON = JSON.stringify(state);
      return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>ParticleFlow 导出</title>
<style>body{margin:0;overflow:hidden;background:#050712;display:flex;align-items:center;justify-content:center;height:100vh}
canvas{max-width:100%;max-height:100%}</style></head>
<body><canvas id="c"></canvas>
<script>
const S=${stateJSON};
const c=document.getElementById('c'),ctx=c.getContext('2d');
c.width=1920;c.height=1080;
function draw(t){
  ctx.fillStyle='#050712';ctx.fillRect(0,0,c.width,c.height);
  for(const el of S.elements||[]){
    if(el.hidden)continue;
    ctx.save();ctx.translate(el.x,el.y);ctx.rotate((el.rotation||0)*Math.PI/180);
    ctx.globalAlpha=el.opacity;ctx.fillStyle=el.fill||'#6366F1';
    const hw=el.width/2,hh=el.height/2;
    if(el.type==='rect')ctx.fillRect(-hw,-hh,el.width,el.height);
    else if(el.type==='circle'){ctx.beginPath();ctx.ellipse(0,0,hw,hh,0,0,Math.PI*2);ctx.fill();}
    else if(el.type==='text'){ctx.font=(el.fontSize||24)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(el.text||'Text',0,0);}
    ctx.restore();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
<\/script></body></html>`;
    },
    downloadFile(data, filename, mime) {
      const blob = data instanceof Uint8Array ? new Blob([data], { type: mime }) : new Blob([data], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };
})();
