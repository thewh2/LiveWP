const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const run = promisify(execFile);
const mediaRoot = path.join(__dirname, '../public/wallpapers');
let activeExports = 0;

module.exports = async function exportForDisplay(req, res) {
  const width = Number(req.query.width);
  const height = Number(req.query.height);
  if (![width, height].every(n => Number.isInteger(n) && n >= 16 && n <= 8192 && n % 2 === 0) ||
      width * height > 8192 * 4320) {
    return res.status(400).send('Unsupported screen dimensions.');
  }
  if (activeExports >= 2) return res.status(429).send('Two videos are being prepared. Please retry shortly.');
  let directory;
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  activeExports++;
  try {
    const catalog = JSON.parse(await fs.promises.readFile(path.join(mediaRoot, 'metadata.json'), 'utf8'));
    const item = catalog.find(entry => entry.id === req.params.id);
    if (!item || path.basename(item.videoFile) !== item.videoFile) return res.sendStatus(404);
    const sourcePath = path.join(mediaRoot, item.videoFile);
    if (!fs.existsSync(sourcePath)) return res.sendStatus(404);
    directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'lifexp-display-'));
    const output = path.join(directory, 'wallpaper.mp4');
    // Crop before enlarging so portrait exports do not allocate an oversized intermediate frame.
    const crop = `crop=w='min(iw,ih*${width}/${height}/sar)':h='min(ih,iw*sar*${height}/${width})'`;
    try {
      await run('ffmpeg', ['-nostdin', '-v', 'error', '-i', sourcePath,
        '-map', '0:v:0', '-map', '0:a:0?', '-vf', `${crop},scale=${width}:${height},setsar=1`,
        '-c:v', 'libx264', '-threads', '3', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-movflags', '+faststart', output], { signal: controller.signal });
    } catch (ffErr) {
      if (ffErr && ffErr.code === 'ENOENT' && !res.destroyed) {
        await new Promise((resolve, reject) => res.download(sourcePath, `${item.id}.mp4`,
          err => err ? reject(err) : resolve()));
        return;
      }
      throw ffErr;
    }
    if (!res.destroyed) {
      await new Promise((resolve, reject) => res.download(output, `${item.id}-${width}x${height}.mp4`,
        err => err ? reject(err) : resolve()));
    }
  } catch (error) {
    if (!res.destroyed && !res.headersSent) res.status(500).send('Could not prepare the wallpaper for this screen.');
  } finally {
    activeExports--;
    if (directory) await fs.promises.rm(directory, { recursive: true, force: true });
  }
};
