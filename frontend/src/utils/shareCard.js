/**
 * Generates and downloads a crisp PNG Match Moment Share Card via HTML Canvas.
 */
export function downloadMatchShareCard({ title, battingTeam, bowlingTeam, scoreboard, headline = '' }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');

  // Sunlit Sage-to-Linen gradient background
  const grad = ctx.createLinearGradient(0, 0, 1080, 600);
  grad.addColorStop(0, '#D5ECDF');
  grad.addColorStop(0.55, '#ECF4EF');
  grad.addColorStop(1, '#F6F3EC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 600);

  // Subtle mowing stripes
  ctx.fillStyle = 'rgba(11, 110, 79, 0.045)';
  for (let x = 0; x < 1080; x += 90) {
    ctx.fillRect(x, 0, 45, 600);
  }

  // White elevated card
  ctx.fillStyle = '#FFFEFB';
  ctx.strokeStyle = '#DFDAD0';
  ctx.lineWidth = 3;
  roundRect(ctx, 64, 64, 952, 472, 36);
  ctx.fill();
  ctx.stroke();

  // Brand top pill
  ctx.fillStyle = '#0B6E4F';
  roundRect(ctx, 112, 112, 224, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillText('●  Krikbuzz Live', 138, 144);

  // Match title
  ctx.fillStyle = '#4A5D54';
  ctx.font = '700 26px Inter, system-ui, sans-serif';
  ctx.fillText(title || `${battingTeam} vs ${bowlingTeam}`, 112, 218);

  // Giant score
  const score = `${scoreboard?.runs ?? 0}/${scoreboard?.wickets ?? 0}`;
  ctx.fillStyle = '#0F241C';
  ctx.font = '900 112px Inter, system-ui, sans-serif';
  ctx.fillText(score, 112, 342);

  // Overs & CRR
  ctx.fillStyle = '#0B6E4F';
  ctx.font = '800 32px Inter, system-ui, sans-serif';
  ctx.fillText(`${scoreboard?.overs ?? '0.0'} ov  •  CRR ${scoreboard?.runRate ?? 0}`, 112, 398);

  // Last 6 balls strip
  const lastSix = (scoreboard?.lastSix || []).slice(-6);
  lastSix.forEach((b, idx) => {
    const cx = 140 + idx * 78;
    const cy = 468;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle =
      b.label === '4' ? '#0B6E4F' : b.label === '6' ? '#6D28D9' : b.label === 'W' ? '#C81E2B' : '#ECE8DF';
    ctx.fill();
    ctx.fillStyle = b.label === '4' || b.label === '6' || b.label === 'W' ? '#FFFFFF' : '#1E2D27';
    ctx.font = '900 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, cx, cy);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  if (headline) {
    ctx.fillStyle = '#4A5D54';
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.fillText(headline.slice(0, 48), 640, 474);
  }

  // Trigger download
  const link = document.createElement('a');
  link.download = `krikbuzz-${battingTeam}-${score.replace('/', '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
