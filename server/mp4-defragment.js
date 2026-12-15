const fs = require('fs');

function iterBoxes(buf, start, end) {
  const boxes = [];
  let p = start;
  while (p + 8 <= end) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    let hdr = 8;
    if (size === 1) {
      if (p + 16 > end) break;
      size = Number(buf.readBigUInt64BE(p + 8));
      hdr = 16;
    } else if (size === 0) {
      size = end - p;
    }
    if (size < hdr || p + size > end) break;
    boxes.push({ type, start: p, dataStart: p + hdr, end: p + size, size });
    p += size;
  }
  return boxes;
}

function makeBox(type, payload) {
  const body = Array.isArray(payload) ? Buffer.concat(payload) : payload;
  const out = Buffer.allocUnsafe(8 + body.length);
  out.writeUInt32BE(out.length, 0);
  out.write(type, 4, 4, 'ascii');
  body.copy(out, 8);
  return out;
}

function makeFullBox(type, version, flags, payload) {
  const body = Array.isArray(payload) ? Buffer.concat(payload) : payload;
  const out = Buffer.allocUnsafe(12 + body.length);
  out.writeUInt32BE(out.length, 0);
  out.write(type, 4, 4, 'ascii');
  out.writeUInt32BE(((version & 0xff) << 24) | (flags & 0xffffff), 8);
  body.copy(out, 12);
  return out;
}

function readDurationBox(buf, box) {
  const ver = buf[box.dataStart];
  if (ver === 1) {
    return { version: 1, timescale: buf.readUInt32BE(box.dataStart + 20) };
  }
  return { version: 0, timescale: buf.readUInt32BE(box.dataStart + 12) };
}

function patchFullBoxDuration(rawBox, duration) {
  const copy = Buffer.from(rawBox);
  const ver = copy[8];
  if (ver === 1) {
    copy.writeBigUInt64BE(BigInt(duration), 32);
  } else {
    copy.writeUInt32BE(duration >>> 0, 24);
  }
  return copy;
}

function patchMvhd(rawBox, duration) {
  return patchFullBoxDuration(rawBox, duration);
}

function patchTkhd(rawBox, duration) {
  const copy = Buffer.from(rawBox);
  const ver = copy[8];
  if (ver === 1) {
    copy.writeBigUInt64BE(BigInt(duration), 36);
  } else {
    copy.writeUInt32BE(duration >>> 0, 28);
  }
  return copy;
}

function patchElst(rawElst, segmentDuration) {
  const copy = Buffer.from(rawElst);
  const ver = copy[8];
  const entryCount = copy.readUInt32BE(12);
  if (entryCount >= 1) {
    if (ver === 1 && copy.length >= 36) {
      copy.writeBigUInt64BE(BigInt(segmentDuration), 16);
    } else if (ver === 0 && copy.length >= 28) {
      copy.writeUInt32BE(segmentDuration >>> 0, 16);
    }
  }
  return copy;
}

function isFragmentedBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 32) return false;
  const top = iterBoxes(buf, 0, buf.length);
  const ftyp = top.find(b => b.type === 'ftyp');
  const hasMoof = top.some(b => b.type === 'moof');
  const isDashBrand = ftyp ? buf.subarray(ftyp.dataStart, Math.min(ftyp.end, ftyp.dataStart + 4)).toString('ascii') === 'dash' : false;
  return hasMoof || isDashBrand;
}

function isFragmentedMp4(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const stat = fs.fstatSync(fd);
    const headLen = Math.min(stat.size, 65536);
    const head = Buffer.allocUnsafe(headLen);
    fs.readSync(fd, head, 0, headLen, 0);
    const top = iterBoxes(head, 0, head.length);
    const ftyp = top.find(b => b.type === 'ftyp');
    if (ftyp && head.subarray(ftyp.dataStart, Math.min(ftyp.end, ftyp.dataStart + 4)).toString('ascii') === 'dash') {
      return true;
    }
    return top.some(b => b.type === 'moof');
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Losslessly converts a single-track fragmented MP4 (DASH ftyp/moof/mdat)
 * into a standard progressive ISO BMFF MP4 (ftyp isom + moov + mdat)
 * compatible with Windows Media Player OCX, Media Foundation, and AVPlayer.
 */
function defragmentMp4Buffer(buf) {
  if (!isFragmentedBuffer(buf)) return null;

  const top = iterBoxes(buf, 0, buf.length);
  const moovBox = top.find(b => b.type === 'moov');
  if (!moovBox) return null;

  const moovKids = iterBoxes(buf, moovBox.dataStart, moovBox.end);
  const mvhdBox = moovKids.find(b => b.type === 'mvhd');
  const trakBoxes = moovKids.filter(b => b.type === 'trak');
  const mvexBox = moovKids.find(b => b.type === 'mvex');
  if (!mvhdBox || trakBoxes.length !== 1) return null;

  let trexDefaults = { dur: 0, size: 0, flags: 0 };
  if (mvexBox) {
    const mvexKids = iterBoxes(buf, mvexBox.dataStart, mvexBox.end);
    const trex = mvexKids.find(b => b.type === 'trex');
    if (trex) {
      trexDefaults = {
        dur: buf.readUInt32BE(trex.dataStart + 12),
        size: buf.readUInt32BE(trex.dataStart + 16),
        flags: buf.readUInt32BE(trex.dataStart + 20)
      };
    }
  }

  const trakBox = trakBoxes[0];
  const trakKids = iterBoxes(buf, trakBox.dataStart, trakBox.end);
  const tkhdBox = trakKids.find(b => b.type === 'tkhd');
  const edtsBox = trakKids.find(b => b.type === 'edts');
  const mdiaBox = trakKids.find(b => b.type === 'mdia');
  if (!tkhdBox || !mdiaBox) return null;

  const mdiaKids = iterBoxes(buf, mdiaBox.dataStart, mdiaBox.end);
  const mdhdBox = mdiaKids.find(b => b.type === 'mdhd');
  const hdlrBox = mdiaKids.find(b => b.type === 'hdlr');
  const minfBox = mdiaKids.find(b => b.type === 'minf');
  if (!mdhdBox || !hdlrBox || !minfBox) return null;

  const minfKids = iterBoxes(buf, minfBox.dataStart, minfBox.end);
  const stblBox = minfKids.find(b => b.type === 'stbl');
  if (!stblBox) return null;

  const stblKids = iterBoxes(buf, stblBox.dataStart, stblBox.end);
  const stsdBox = stblKids.find(b => b.type === 'stsd');
  if (!stsdBox) return null;

  const samples = [];
  const sampleChunks = [];

  for (const moof of top) {
    if (moof.type !== 'moof') continue;
    const moofKids = iterBoxes(buf, moof.dataStart, moof.end);
    for (const traf of moofKids) {
      if (traf.type !== 'traf') continue;
      const trafKids = iterBoxes(buf, traf.dataStart, traf.end);
      const tfhd = trafKids.find(b => b.type === 'tfhd');
      const truns = trafKids.filter(b => b.type === 'trun');
      if (!tfhd || truns.length === 0) continue;

      const tfFlags = buf.readUInt32BE(tfhd.dataStart) & 0xffffff;
      let p = tfhd.dataStart + 8; // skip version+flags+track_id
      let baseDataOffset = (tfFlags & 0x020000) ? moof.start : moof.start;
      if (tfFlags & 0x000001) { baseDataOffset = Number(buf.readBigUInt64BE(p)); p += 8; }
      if (tfFlags & 0x000002) { p += 4; }
      const defDur = (tfFlags & 0x000008) ? buf.readUInt32BE(p) : trexDefaults.dur;
      if (tfFlags & 0x000008) p += 4;
      const defSize = (tfFlags & 0x000010) ? buf.readUInt32BE(p) : trexDefaults.size;
      if (tfFlags & 0x000010) p += 4;
      const defFlags = (tfFlags & 0x000020) ? buf.readUInt32BE(p) : trexDefaults.flags;

      let cursorOffset = baseDataOffset;

      for (const trun of truns) {
        const trVer = buf[trun.dataStart];
        const trFlags = buf.readUInt32BE(trun.dataStart) & 0xffffff;
        const count = buf.readUInt32BE(trun.dataStart + 4);
        let tp = trun.dataStart + 8;

        let dataOffset = 0;
        if (trFlags & 0x000001) { dataOffset = buf.readInt32BE(tp); tp += 4; cursorOffset = baseDataOffset + dataOffset; }
        let firstFlags = defFlags;
        if (trFlags & 0x000004) { firstFlags = buf.readUInt32BE(tp); tp += 4; }

        let trunBytes = 0;
        const trunStartOffset = cursorOffset;

        for (let i = 0; i < count; i++) {
          const dur = (trFlags & 0x000100) ? buf.readUInt32BE(tp) : defDur;
          if (trFlags & 0x000100) tp += 4;
          const sz = (trFlags & 0x000200) ? buf.readUInt32BE(tp) : defSize;
          if (trFlags & 0x000200) tp += 4;
          let flags = (i === 0 && (trFlags & 0x000004)) ? firstFlags : defFlags;
          if (trFlags & 0x000400) { flags = buf.readUInt32BE(tp); tp += 4; }
          let cts = 0;
          if (trFlags & 0x000800) {
            cts = (trVer === 0) ? buf.readUInt32BE(tp) : buf.readInt32BE(tp);
            tp += 4;
          }

          const isSync = (flags & 0x00010000) === 0;
          samples.push({ dur, size: sz, isSync, cts });
          trunBytes += sz;
        }

        if (trunStartOffset + trunBytes > buf.length) return null;
        sampleChunks.push(buf.subarray(trunStartOffset, trunStartOffset + trunBytes));
        cursorOffset = trunStartOffset + trunBytes;
      }
    }
  }

  if (samples.length === 0) return null;

  const totalMdhdDur = samples.reduce((s, x) => s + x.dur, 0);
  const { timescale: mvhdTs } = readDurationBox(buf, mvhdBox);
  const { timescale: mdhdTs } = readDurationBox(buf, mdhdBox);
  const totalMvhdDur = mdhdTs > 0 ? Math.round((totalMdhdDur * mvhdTs) / mdhdTs) : totalMdhdDur;

  // stts
  const sttsEntries = [];
  for (const s of samples) {
    const last = sttsEntries[sttsEntries.length - 1];
    if (last && last.delta === s.dur) last.count++;
    else sttsEntries.push({ count: 1, delta: s.dur });
  }
  const sttsPayload = Buffer.allocUnsafe(4 + sttsEntries.length * 8);
  sttsPayload.writeUInt32BE(sttsEntries.length, 0);
  sttsEntries.forEach((e, i) => {
    sttsPayload.writeUInt32BE(e.count, 4 + i * 8);
    sttsPayload.writeUInt32BE(e.delta, 8 + i * 8);
  });
  const sttsBox = makeFullBox('stts', 0, 0, sttsPayload);

  // ctts (if any non-zero cts)
  const hasCts = samples.some(s => s.cts !== 0);
  const hasNegCts = samples.some(s => s.cts < 0);
  let cttsBox = null;
  if (hasCts) {
    const cttsEntries = [];
    for (const s of samples) {
      const last = cttsEntries[cttsEntries.length - 1];
      if (last && last.offset === s.cts) last.count++;
      else cttsEntries.push({ count: 1, offset: s.cts });
    }
    const cttsPayload = Buffer.allocUnsafe(4 + cttsEntries.length * 8);
    cttsPayload.writeUInt32BE(cttsEntries.length, 0);
    cttsEntries.forEach((e, i) => {
      cttsPayload.writeUInt32BE(e.count, 4 + i * 8);
      if (hasNegCts) cttsPayload.writeInt32BE(e.offset, 8 + i * 8);
      else cttsPayload.writeUInt32BE(e.offset >>> 0, 8 + i * 8);
    });
    cttsBox = makeFullBox('ctts', hasNegCts ? 1 : 0, 0, cttsPayload);
  }

  // stss (sync frames)
  const syncIndices = [];
  samples.forEach((s, idx) => { if (s.isSync) syncIndices.push(idx + 1); });
  let stssBox = null;
  if (syncIndices.length > 0 && syncIndices.length < samples.length) {
    const stssPayload = Buffer.allocUnsafe(4 + syncIndices.length * 4);
    stssPayload.writeUInt32BE(syncIndices.length, 0);
    syncIndices.forEach((n, i) => stssPayload.writeUInt32BE(n, 4 + i * 4));
    stssBox = makeFullBox('stss', 0, 0, stssPayload);
  }

  // stsc (1 chunk holding all samples)
  const stscPayload = Buffer.allocUnsafe(16);
  stscPayload.writeUInt32BE(1, 0); // entry_count
  stscPayload.writeUInt32BE(1, 4); // first_chunk
  stscPayload.writeUInt32BE(samples.length, 8); // samples_per_chunk
  stscPayload.writeUInt32BE(1, 12); // sample_description_index
  const stscBox = makeFullBox('stsc', 0, 0, stscPayload);

  // stsz
  const stszPayload = Buffer.allocUnsafe(8 + samples.length * 4);
  stszPayload.writeUInt32BE(0, 0);
  stszPayload.writeUInt32BE(samples.length, 4);
  samples.forEach((s, i) => stszPayload.writeUInt32BE(s.size, 8 + i * 4));
  const stszBox = makeFullBox('stsz', 0, 0, stszPayload);

  // Standard ftyp (isom)
  const ftypPayload = Buffer.allocUnsafe(20);
  ftypPayload.write('isom', 0, 4, 'ascii');
  ftypPayload.writeUInt32BE(0x200, 4);
  ftypPayload.write('isom', 8, 4, 'ascii');
  ftypPayload.write('iso2', 12, 4, 'ascii');
  ftypPayload.write('avc1', 16, 4, 'ascii');
  const ftypOut = makeBox('ftyp', ftypPayload);

  const buildMoov = (chunkOffset) => {
    const stcoPayload = Buffer.allocUnsafe(8);
    stcoPayload.writeUInt32BE(1, 0);
    stcoPayload.writeUInt32BE(chunkOffset >>> 0, 4);
    const stcoBox = makeFullBox('stco', 0, 0, stcoPayload);

    const stsdRaw = buf.subarray(stsdBox.start, stsdBox.end);
    const stblChildren = [stsdRaw, sttsBox];
    if (stssBox) stblChildren.push(stssBox);
    if (cttsBox) stblChildren.push(cttsBox);
    stblChildren.push(stscBox, stszBox, stcoBox);
    const newStbl = makeBox('stbl', stblChildren);

    const newMinfChildren = minfKids.map(k => (k.type === 'stbl' ? newStbl : buf.subarray(k.start, k.end)));
    const newMinf = makeBox('minf', newMinfChildren);

    const newMdhd = patchFullBoxDuration(buf.subarray(mdhdBox.start, mdhdBox.end), totalMdhdDur);
    const newMdiaChildren = mdiaKids.map(k => {
      if (k.type === 'mdhd') return newMdhd;
      if (k.type === 'minf') return newMinf;
      return buf.subarray(k.start, k.end);
    });
    const newMdia = makeBox('mdia', newMdiaChildren);

    const newTkhd = patchTkhd(buf.subarray(tkhdBox.start, tkhdBox.end), totalMvhdDur);
    let newEdts = null;
    if (edtsBox) {
      const edtsKids = iterBoxes(buf, edtsBox.dataStart, edtsBox.end);
      const elst = edtsKids.find(k => k.type === 'elst');
      if (elst) {
        newEdts = makeBox('edts', patchElst(buf.subarray(elst.start, elst.end), totalMvhdDur));
      }
    }

    const newTrakChildren = [];
    for (const k of trakKids) {
      if (k.type === 'tkhd') newTrakChildren.push(newTkhd);
      else if (k.type === 'edts') { if (newEdts) newTrakChildren.push(newEdts); }
      else if (k.type === 'mdia') newTrakChildren.push(newMdia);
      else newTrakChildren.push(buf.subarray(k.start, k.end));
    }
    const newTrak = makeBox('trak', newTrakChildren);

    const newMvhd = patchMvhd(buf.subarray(mvhdBox.start, mvhdBox.end), totalMvhdDur);
    const newMoovChildren = [];
    for (const k of moovKids) {
      if (k.type === 'mvex') continue;
      if (k.type === 'mvhd') newMoovChildren.push(newMvhd);
      else if (k.type === 'trak') newTrakChildren.length && newMoovChildren.push(newTrak);
      else newMoovChildren.push(buf.subarray(k.start, k.end));
    }
    return makeBox('moov', newMoovChildren);
  };

  // First pass to compute exact moov length, then patch exact stco offset
  const probeMoov = buildMoov(0);
  const mdatDataOffset = ftypOut.length + probeMoov.length + 8;
  const finalMoov = buildMoov(mdatDataOffset);

  const mdatPayloadSize = sampleChunks.reduce((s, c) => s + c.length, 0);
  const mdatHeader = Buffer.allocUnsafe(8);
  mdatHeader.writeUInt32BE(8 + mdatPayloadSize, 0);
  mdatHeader.write('mdat', 4, 4, 'ascii');

  return Buffer.concat([ftypOut, finalMoov, mdatHeader, ...sampleChunks]);
}

function defragmentMp4File(filePath) {
  const input = fs.readFileSync(filePath);
  const out = defragmentMp4Buffer(input);
  if (!out) return false;
  const tmpPath = filePath + '.defrag.tmp';
  fs.writeFileSync(tmpPath, out);
  fs.renameSync(tmpPath, filePath);
  return true;
}

module.exports = {
  isFragmentedBuffer,
  isFragmentedMp4,
  defragmentMp4Buffer,
  defragmentMp4File
};
