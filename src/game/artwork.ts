export type CutInType =
  | 'sova_smug'
  | 'sova_shock'
  | 'ally_rage'
  | 'ally_tk'
  | 'brim_taunt'
  | 'brim_fried';

export type WeaponIconType = 'vandal' | 'phantom' | 'operator' | 'shock';

const OUTLINE = '#111827';

/**
 * Draws faithful VALORANT-style Sova (NO hood! Flowing blonde hair, glowing cyan right bionic eye,
 * fur-trimmed blue owl cape, dark navy tactical armor, glowing cyan bow).
 */
export function drawFaithfulSova(
  ctx: CanvasRenderingContext2D,
  mode: 'plant' | 'bow' | 'run',
  aimAngleDeg: number,
  t: number
) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (mode === 'plant') {
    // --- CROUCHING PLANTING POSE (side-view facing right) ---
    // Back flowing blue cape
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-22, -126);
    ctx.quadraticCurveTo(-78, -95, -88, -22);
    ctx.lineTo(-42, -16);
    ctx.quadraticCurveTo(-36, -65, -8, -110);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Quiver with glowing shock arrows on back
    ctx.save();
    ctx.translate(-34, -125);
    ctx.rotate(-0.55);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -28, 20, 56);
    ctx.strokeRect(-10, -28, 20, 56);
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * 5, -28);
      ctx.lineTo(i * 6, -46);
      ctx.stroke();
    }
    ctx.restore();

    // Kneeling legs (dark navy pants + knee pads + boots)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    // Back kneeling leg
    ctx.beginPath();
    ctx.moveTo(-26, -62);
    ctx.lineTo(-48, -16);
    ctx.lineTo(-8, -8);
    ctx.lineTo(2, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front bent knee leg
    ctx.fillStyle = '#273549';
    ctx.beginPath();
    ctx.moveTo(-14, -74);
    ctx.lineTo(30, -56);
    ctx.lineTo(18, -8);
    ctx.lineTo(-6, -12);
    ctx.lineTo(6, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tactical boots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-8, -20, 34, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Torso leaned forward (navy armor with cyan accents)
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.moveTo(-28, -126);
    ctx.lineTo(18, -120);
    ctx.lineTo(12, -58);
    ctx.lineTo(-32, -62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iconic white/silver wolf-fur collar on shoulders
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-36, -130);
    ctx.lineTo(-22, -142);
    ctx.lineTo(-4, -134);
    ctx.lineTo(14, -142);
    ctx.lineTo(24, -126);
    ctx.lineTo(6, -114);
    ctx.lineTo(-28, -118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Arms reaching down to plant the Spike!
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(8, -114);
    ctx.lineTo(54, -76);
    ctx.lineTo(74, -44);
    ctx.lineTo(56, -34);
    ctx.lineTo(38, -64);
    ctx.lineTo(-4, -96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gloves typing on Spike
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(68, -38, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head (Faithful blonde flowing hair + glowing cyan right eye, NO HOOD!)
    drawSovaHead(ctx, 16, -162, 'focused', t);
  } else {
    // --- STANDING BOW / RUNNING POSE ---
    const isRun = mode === 'run';
    const swing = isRun ? Math.sin(t * 22) * 26 : 0;

    // Flowing blue owl cape
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-18, -182);
    ctx.quadraticCurveTo(-78 - (isRun ? 24 : 0), -110, -86 - (isRun ? 32 : 0), -26);
    ctx.lineTo(-36, -24);
    ctx.quadraticCurveTo(-30, -90, -4, -165);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cape gold/cyan owl trim stripe
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-76, -38);
    ctx.lineTo(-42, -36);
    ctx.stroke();

    // Quiver on back
    ctx.save();
    ctx.translate(-30, -178);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.fillRect(-9, -24, 18, 56);
    ctx.strokeRect(-9, -24, 18, 56);
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(i * 5, -24);
      ctx.lineTo(i * 6, -42);
      ctx.stroke();
    }
    ctx.restore();

    // Legs
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    // Back leg
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-16, -98);
    ctx.lineTo(-34 - swing, -14);
    ctx.lineTo(-8 - swing, -12);
    ctx.lineTo(4, -95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front leg
    ctx.fillStyle = '#273549';
    ctx.beginPath();
    ctx.moveTo(4, -98);
    ctx.lineTo(28 + swing, -14);
    ctx.lineTo(2 + swing, -12);
    ctx.lineTo(-10, -95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Boots
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-38 - swing, -22, 34, 22, 6);
    ctx.roundRect(-2 + swing, -22, 36, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Torso (Dark navy tactical vest + glowing blue core lines)
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.roundRect(-24, -184, 48, 90, 12);
    ctx.fill();
    ctx.stroke();

    // Armor chest plate & belt
    ctx.fillStyle = '#334155';
    ctx.fillRect(-20, -172, 40, 42);
    ctx.strokeRect(-20, -172, 40, 42);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-10, -162, 20, 6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-25, -108, 50, 14);
    ctx.strokeRect(-25, -108, 50, 14);

    // White fur shoulder collar (Sova's signature look!)
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-34, -182);
    ctx.lineTo(-18, -196);
    ctx.lineTo(0, -188);
    ctx.lineTo(18, -196);
    ctx.lineTo(32, -180);
    ctx.lineTo(14, -168);
    ctx.lineTo(-22, -170);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head (blonde hair, NO HOOD, glowing right bionic eye)
    drawSovaHead(ctx, 4, -220, isRun ? 'panic' : 'smug', t);

    // Bow & Arms rotating with aimAngleDeg!
    const bowRad = isRun ? -0.3 : -((Math.min(130, Math.max(20, aimAngleDeg)) * Math.PI) / 180);
    ctx.save();
    ctx.translate(10, -162);
    ctx.rotate(bowRad);

    // Extended bow arm
    ctx.fillStyle = '#1d4ed8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(0, -10, 56, 20, 8);
    ctx.fill();
    ctx.stroke();

    // Hunter's futuristic energy bow
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(44, 0, 54, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(44, 0, 54, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    // Glowing bowstring
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(57, -52);
    ctx.lineTo(28, 0);
    ctx.lineTo(57, 52);
    ctx.stroke();

    // Loaded Shock Bolt arrow
    if (!isRun) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(116, 0);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(128, 0);
      ctx.lineTo(106, -9);
      ctx.lineTo(106, 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawSovaHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  mood: 'focused' | 'smug' | 'panic',
  t: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.8;

  // Back blonde flowing long hair (NO HOOD!)
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(-24, -14);
  ctx.quadraticCurveTo(-48, 4, -42, 34);
  ctx.lineTo(-22, 26);
  ctx.lineTo(-14, 34);
  ctx.lineTo(-6, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Face oval
  ctx.fillStyle = '#fde2c4';
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blonde hair top + iconic swept bangs
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.quadraticCurveTo(-24, -36, 8, -32);
  ctx.quadraticCurveTo(32, -28, 28, -4);
  ctx.lineTo(14, -14);
  ctx.lineTo(4, -2);
  ctx.lineTo(-4, -14);
  ctx.lineTo(-14, 16);
  ctx.quadraticCurveTo(-28, 10, -26, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iconic Glowing Cyan Right Bionic Eye!
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(12, -2, 8, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(13, -2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(14.5, -3.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Expressive eyebrow & mouth
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, -11);
  ctx.lineTo(22, mood === 'panic' ? -15 : -8);
  ctx.stroke();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  if (mood === 'focused') {
    // Gritted teeth planting expression + sweat drop!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 9, 14, 7);
    ctx.strokeRect(6, 9, 14, 7);
    // Sweat drop
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-8, -10 + Math.sin(t * 10) * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'panic') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(12, 12, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Confident smirk
    ctx.beginPath();
    ctx.moveTo(6, 11);
    ctx.quadraticCurveTo(15, 16, 21, 9);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws faithful comedic Brimstone (orange beret, thick brown mustache & beard,
 * muscular arms with cyan sky-smoke bracer tablet, navy & orange armor, rifle).
 */
export function drawFaithfulBrimstone(
  ctx: CanvasRenderingContext2D,
  mode: 'run' | 'defuse' | 'shoot' | 'teabag',
  t: number
) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;

  const swing = mode === 'run' ? Math.sin(t * 20) * 24 : 0;

  // Heavy combat legs
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-26 - swing * 0.5, -92, 24, 78, 8);
  ctx.roundRect(4 + swing * 0.5, -92, 24, 78, 8);
  ctx.fill();
  ctx.stroke();

  // Heavy boots
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-34 - swing * 0.5, -24, 34, 24, 6);
  ctx.roundRect(0 + swing * 0.5, -24, 34, 24, 6);
  ctx.fill();
  ctx.stroke();

  // Burly Torso (Navy armor + Orange shoulder straps)
  ctx.fillStyle = '#273549';
  ctx.beginPath();
  ctx.roundRect(-34, -186, 68, 100, 14);
  ctx.fill();
  ctx.stroke();

  // Orange tactical straps & vest pouches
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-26, -184, 14, 94);
  ctx.strokeRect(-26, -184, 14, 94);
  ctx.fillRect(12, -184, 14, 94);
  ctx.strokeRect(12, -184, 14, 94);

  ctx.fillStyle = '#475569';
  ctx.fillRect(-30, -148, 60, 44);
  ctx.strokeRect(-30, -148, 60, 44);

  // Muscular arm + glowing cyan Sky Smoke wrist bracer!
  ctx.fillStyle = '#f3c69f';
  ctx.beginPath();
  ctx.roundRect(-64, -158, 52, 24, 10);
  ctx.fill();
  ctx.stroke();

  // Sky Smoke bracer tablet
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-52, -160, 26, 28);
  ctx.strokeRect(-52, -160, 26, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-48, -155, 18, 18);

  // Rifle (held forward facing left)
  if (mode !== 'defuse') {
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.roundRect(-112, -152, 76, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-74, -152, 22, 7);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-84, -134, 12, 22);
    ctx.strokeRect(-84, -134, 12, 22);
  }

  // Head (Older tough commander facing left)
  ctx.save();
  ctx.translate(-4, -214);
  // Face
  ctx.fillStyle = '#f3c69f';
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Thick brown beard & bushy mustache!
  ctx.fillStyle = '#6b4226';
  ctx.beginPath();
  ctx.moveTo(-28, 2);
  ctx.quadraticCurveTo(-30, 34, 0, 36);
  ctx.quadraticCurveTo(28, 32, 26, 4);
  ctx.lineTo(14, 12);
  ctx.lineTo(-14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Angry scowl / taunting grin inside beard
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-20, 8, 18, 8, 3);
  ctx.fill();
  ctx.stroke();

  // Eyes & bushy brows
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-13, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2c17';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(-4, -10);
  ctx.stroke();

  // Signature ORANGE BERET HAT!
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, -16);
  ctx.quadraticCurveTo(-24, -44, 18, -38);
  ctx.quadraticCurveTo(42, -32, 30, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Beret emblem
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-14, -30, 10, 10);
  ctx.restore();

  ctx.restore();
}

/**
 * Draws Enemy Cover Agent (Reyna-inspired purple/black agent who rushes in to cover Brimstone and gets sprayed down!)
 */
export function drawEnemyCoverReyna(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;

  const swing = Math.sin(t * 24) * 24;

  // Legs
  ctx.fillStyle = '#1e1b2e';
  ctx.beginPath();
  ctx.roundRect(-20 - swing * 0.5, -90, 20, 78, 7);
  ctx.roundRect(4 + swing * 0.5, -90, 20, 78, 7);
  ctx.fill();
  ctx.stroke();

  // Purple & black bodysuit torso
  ctx.fillStyle = '#581c87';
  ctx.beginPath();
  ctx.roundRect(-24, -180, 48, 94, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d946ef';
  ctx.fillRect(-12, -164, 24, 14);

  // Rifle pointing left
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-98, -148, 74, 16);
  ctx.strokeRect(-98, -148, 74, 16);

  // Head + purple long hair
  ctx.save();
  ctx.translate(-2, -208);
  ctx.fillStyle = '#2e1065';
  ctx.beginPath();
  ctx.arc(10, 8, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d49a74';
  ctx.beginPath();
  ctx.arc(-4, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing purple eyes
  ctx.fillStyle = '#e879f9';
  ctx.beginPath();
  ctx.arc(-14, -4, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Purple bangs
  ctx.fillStyle = '#4c1d95';
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.quadraticCurveTo(-8, -36, 22, -20);
  ctx.lineTo(14, 12);
  ctx.lineTo(0, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws hilarious anime-style Funny Face (変顔) Cut-In Banner across the screen!
 */
export function drawFunnyCutIn(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  type: CutInType,
  text: string,
  progress: number // 0..1
) {
  const slideIn = Math.min(1, progress * 6.5);
  const fadeOut = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;
  const alpha = slideIn * fadeOut;

  const isAlly = type === 'sova_smug' || type === 'sova_shock' || type === 'ally_rage' || type === 'ally_tk';
  const bandColor =
    type === 'sova_smug'
      ? '#0284c7'
      : type === 'sova_shock' || type === 'ally_tk'
      ? '#d97706'
      : type === 'ally_rage'
      ? '#2563eb'
      : '#dc2626';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w / 2, h * 0.34);
  ctx.rotate(isAlly ? -0.05 : 0.05);

  const offsetX = (1 - slideIn) * (isAlly ? -420 : 420);
  ctx.translate(offsetX, 0);

  // Diagonal comic cut-in strip
  ctx.fillStyle = bandColor;
  ctx.fillRect(-340, -68, 680, 136);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7;
  ctx.strokeRect(-340, -68, 680, 136);

  // Inner comic speed stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = -300; i < 300; i += 44) {
    ctx.fillRect(i, -64, 18, 128);
  }

  // Draw the hilarious close-up Funny Face portrait!
  ctx.save();
  ctx.translate(-145, 4);
  drawFunnyFacePortrait(ctx, type);
  ctx.restore();

  // Giant screaming comic text!
  ctx.font = '900 28px "Noto Sans JP", sans-serif';
  ctx.textAlign = 'left';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(text, -62, 10, 315);
  ctx.fillStyle = '#fef08a';
  ctx.fillText(text, -62, 10, 315);

  ctx.restore();
}

function drawFunnyFacePortrait(ctx: CanvasRenderingContext2D, type: CutInType) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;

  // Circular portrait frame
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (type === 'sova_smug' || type === 'sova_shock') {
    const isShock = type === 'sova_shock';
    // Blonde Sova hair
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -8, 46, Math.PI, 0);
    ctx.lineTo(42, 20);
    ctx.lineTo(-42, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Face
    ctx.fillStyle = '#fde2c4';
    ctx.beginPath();
    ctx.ellipse(0, 4, 34, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blonde swept bangs
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.lineTo(-10, -34);
    ctx.lineTo(14, -28);
    ctx.lineTo(36, -8);
    ctx.lineTo(12, -16);
    ctx.lineTo(-4, -2);
    ctx.lineTo(-20, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isShock) {
      // Popping bug-eyes + jaw dropped white eyes!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-14, -4, 13, 0, Math.PI * 2);
      ctx.arc(14, -4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-14, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(14, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      // Giant screaming mouth
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(0, 24, 16, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Ultimate smug goofy grin ("ニチャァ...")
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-13, -4, 9, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(14, -4, 11, 8, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-11, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(15, -3, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Huge toothy smug grin
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.quadraticCurveTo(0, 34, 24, 10);
      ctx.quadraticCurveTo(0, 18, -22, 12);
      ctx.fill();
      ctx.stroke();
    }
  } else if (type === 'ally_rage' || type === 'ally_tk') {
    const isTk = type === 'ally_tk';
    // Ally Sage/Jett funny rage face!
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -6, 42, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde2c4';
    ctx.beginPath();
    ctx.arc(0, 4, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rage vein mark on forehead!
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(16, -24);
    ctx.lineTo(22, -18);
    ctx.moveTo(22, -24);
    ctx.lineTo(16, -18);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;

    // Bulging furious eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-13, -4, 11, 0, Math.PI * 2);
    ctx.arc(13, -4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isTk) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-11, -3, 3, 0, Math.PI * 2);
      ctx.arc(11, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Giant shouting mouth with teeth!
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.roundRect(-20, 10, 40, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-16, 11, 32, 6);
    ctx.fillRect(-16, 25, 32, 6);
  } else {
    // BRIMSTONE FUNNY FACE (taunt or fried!)
    const isFried = type === 'brim_fried';
    // Face
    ctx.fillStyle = isFried ? '#a16207' : '#f3c69f';
    ctx.beginPath();
    ctx.arc(0, 4, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Orange beret flying slightly off head!
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, isFried ? -36 : -28, 38, 16, isFried ? -0.25 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Thick funny mustache & beard
    ctx.fillStyle = isFried ? '#292524' : '#6b4226';
    ctx.beginPath();
    ctx.arc(0, 14, 34, 0, Math.PI);
    ctx.fill();
    ctx.stroke();

    // Huge comedic eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-14, -4, isFried ? 14 : 11, 0, Math.PI * 2);
    ctx.arc(14, -4, isFried ? 14 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isFried) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-12, -3, 3.5, 0, Math.PI * 2);
      ctx.arc(12, -3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth
    ctx.fillStyle = isFried ? '#ef4444' : '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-18, 12, 36, isFried ? 20 : 12, 6);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Crisp VALORANT-style Kill Feed Weapon Silhouette + optional Headshot icon
 */
export function drawWeaponSilhouette(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponIconType,
  cx: number,
  cy: number,
  isHeadshot: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';

  if (weapon === 'shock') {
    // Shock bolt arrow icon
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(6, -5);
    ctx.lineTo(6, 5);
    ctx.closePath();
    ctx.fill();
  } else if (weapon === 'operator') {
    // Long sniper silhouette
    ctx.fillRect(-16, -2, 30, 4);
    ctx.fillRect(-6, -6, 10, 3);
    ctx.fillRect(-14, 2, 6, 4);
  } else {
    // Vandal / Phantom rifle silhouette
    ctx.fillRect(-14, -3, 24, 5);
    ctx.fillRect(10, -2, 5, 2);
    ctx.fillRect(-14, 2, 6, 4);
    ctx.fillRect(-2, 2, 4, 6);
  }

  if (isHeadshot) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(20, 0, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(20, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
