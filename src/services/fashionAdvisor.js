/**
 * Modix AI Fashion Advisor Engine
 * Evaluates outfit harmony against avatar skin undertone, height,
 * body somatotype, and equipped garments.
 */

const PALETTES = {
  light: [
    { name: 'Marfil', hex: '#EDE7DC' },
    { name: 'Obsidiana', hex: '#1B1B1F' },
    { name: 'Azul Noche', hex: '#1E2A3D' },
    { name: 'Camello', hex: '#B99770' },
    { name: 'Burdeos', hex: '#5D232A' }
  ],
  medium: [
    { name: 'Arena', hex: '#CBB496' },
    { name: 'Oliva', hex: '#4F5841' },
    { name: 'Terracota', hex: '#9E5840' },
    { name: 'Crema', hex: '#F0EAE0' },
    { name: 'Grafito', hex: '#28292E' }
  ],
  olive: [
    { name: 'Esmeralda', hex: '#1E4D3E' },
    { name: 'Champán', hex: '#D4B475' },
    { name: 'Marino', hex: '#1A2438' },
    { name: 'Hueso', hex: '#ECE8DF' },
    { name: 'Moca', hex: '#4E392E' }
  ],
  deep: [
    { name: 'Oro Cálido', hex: '#D6A954' },
    { name: 'Marfil', hex: '#F4F0E6' },
    { name: 'Cobalto', hex: '#23468C' },
    { name: 'Vino', hex: '#631D2D' },
    { name: 'Cacao', hex: '#3D281F' }
  ]
};

export function classifySkinTone(hex) {
  const clean = (hex || '#d8aa86').replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 200;
  const g = parseInt(clean.substring(2, 4), 16) || 160;
  const b = parseInt(clean.substring(4, 6), 16) || 130;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (lum > 188) return 'light';
  if (lum > 142) return 'medium';
  if (lum > 102) return 'olive';
  return 'deep';
}

export function evaluateOutfit(avatarState) {
  const { height, somatotype, skinTone, equippedTop, equippedBottom } = avatarState;
  const toneKey = classifySkinTone(skinTone);
  const palette = PALETTES[toneKey];

  let score = 78;
  const insights = [];

  if (equippedTop && equippedBottom) {
    score += 10;
    insights.push({
      status: 'emerald',
      title: 'Conjunto equilibrado',
      text: `La combinación de ${equippedTop.name} con ${equippedBottom.name} crea una silueta editorial limpia y proporcionada.`
    });
  } else {
    insights.push({
      status: 'amber',
      title: 'Completa el look',
      text: 'Equipa una prenda superior e inferior desde Mi Armario para obtener el puntaje completo de armonía.'
    });
  }

  // Height advice
  if (height < 168) {
    score += equippedBottom?.wide ? 3 : 5;
    insights.push({
      status: 'emerald',
      title: 'Ideal para tu estatura',
      text: `Con ${height} cm, los tiros altos y líneas verticales limpias estilizan y alargan la pierna visualmente.`
    });
  } else if (height > 182) {
    score += 6;
    insights.push({
      status: 'emerald',
      title: 'Proporción de pasarela',
      text: `Con ${height} cm, puedes permitirte contraste tonal entre torso y pantalón y cortes amplios.`
    });
  } else {
    score += 5;
    insights.push({
      status: 'emerald',
      title: 'Balance anatómico óptimo',
      text: `Tu estatura (${height} cm) favorece tanto siluetas entalladas como americanas estructuradas.`
    });
  }

  // Somatotype tailoring tip
  const bodyAdvice = {
    ectomorfo: 'Capas estructuradas, solapas definidas y tejidos con caída añaden presencia sin recargar.',
    mesomorfo: 'Cortes sastre rectos y telas fluidas resaltan la proporción natural de hombros y cintura.',
    endomorfo: 'Tonos oscuros continuos en la línea central y blazers abiertos estilizan con máxima elegancia.'
  };
  insights.push({
    status: 'emerald',
    title: `Corte sugerido · ${somatotype.charAt(0).toUpperCase() + somatotype.slice(1)}`,
    text: bodyAdvice[somatotype] || bodyAdvice.mesomorfo
  });

  // Skin undertone highlight
  const toneLabels = {
    light: 'tez clara',
    medium: 'tez media cálida',
    olive: 'tez oliva',
    deep: 'tez profunda'
  };
  insights.push({
    status: 'emerald',
    title: 'Resalta tu tono de piel',
    text: `Para ${toneLabels[toneKey]}, la paleta inferior maximiza luminosidad facial y contraste de lujo.`
  });

  score = Math.min(98, score);

  return {
    score,
    headline: score >= 92 ? 'Match de Lujo' : score >= 85 ? 'Excelente Armonía' : 'Look en Evolución',
    summary: `Análisis personalizado según ${height} cm, contextura ${somatotype} y ${toneLabels[toneKey]}.`,
    insights,
    palette,
    toneLabel: toneLabels[toneKey]
  };
}
