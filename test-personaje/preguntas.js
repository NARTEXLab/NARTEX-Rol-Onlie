// Test de creación de personaje (texto de Javier). Cada pregunta: [texto, opciones A..F]
window.TEST_SECCIONES = [
  { t: 'Identidad y presencia', p: [
    ['¿Cómo te describen normalmente los demás?', ['Líder natural, aunque no siempre quiera serlo', 'El gracioso / el que relaja el ambiente', 'El callado pero observador', 'El intenso / pasional', 'El protector del grupo', 'El raro / creativo / imprevisible']],
    ['En un grupo nuevo, tú sueles…', ['Tomar la iniciativa', 'Adaptarte rápido y socializar', 'Observar antes de actuar', 'Cuestionar las normas', 'Asegurarte de que todos estén bien', 'Ir a tu bola']],
    ['Tu sentido del humor es más bien…', ['Sarcástico', 'Tonto / absurdo', 'Negro', 'Seco', 'Apenas hago bromas', 'Cambia según el día']],
  ]},
  { t: 'Moral, creencias y decisiones', p: [
    ['Si una norma es injusta, tú…', ['La rompes sin dudar', 'Buscas una forma creativa de saltártela', 'Intentas cambiarla desde dentro', 'La cumples, pero de mala gana', 'Depende de a quién afecte']],
    ['¿Qué valoras más?', ['Libertad', 'Lealtad', 'Conocimiento', 'Poder', 'Justicia', 'Diversión']],
    ['En un conflicto serio, sueles…', ['Enfrentarlo de frente', 'Mediar', 'Evitarlo si puedes', 'Analizarlo fríamente', 'Proteger a los tuyos cueste lo que cueste']],
  ]},
  { t: 'Acción y peligro', p: [
    ['En una situación peligrosa…', ['Te lanzas sin pensar', 'Planeas algo rápido', 'Esperas el momento justo', 'Improvisas', 'Cubres al resto']],
    ['¿Qué te da más satisfacción?', ['Ganar un combate', 'Resolver algo con ingenio', 'Engañar al enemigo', 'Superarte a ti mismo', 'Ayudar a otro']],
    ['Si todo sale mal…', ['Te enfadas', 'Te ríes', 'Te culpas', 'Aprendes para la próxima', 'Buscas a quién proteger']],
  ]},
  { t: 'Mente y emociones', p: [
    ['Te mueves más por…', ['Razón', 'Emoción', 'Intuición', 'Instinto']],
    ['¿Cómo gestionas la presión?', ['Mejoro bajo presión', 'Me bloqueo', 'Me adapto', 'Exploto', 'Me aíslo']],
    ['Tu mayor defecto es…', ['Impulsividad', 'Orgullo', 'Desconfianza', 'Falta de constancia', 'Exceso de empatía', 'Caos']],
  ]},
  { t: 'Estética y cuerpo (sí, importa 😏)', p: [
    ['Te imaginas a tu personaje más…', ['Alto e imponente', 'Ágil y rápido', 'Normal / equilibrado', 'Pequeño pero intenso', 'Grande y fuerte']],
    ['Prefieres destacar por…', ['Fuerza', 'Inteligencia', 'Carisma', 'Destreza', 'Resistencia']],
    ['Estilo visual que te atrae más:', ['Elegante', 'Salvaje', 'Oscuro', 'Minimalista', 'Llamativo']],
  ]},
  { t: 'Fantasía pura', p: [
    ['El tipo de poder que más te flipa:', ['Magia arcana', 'Magia natural', 'Fuerza bruta', 'Habilidades físicas', 'Fe / lo divino', 'Trucos, sombras, engaño']],
    ['En una historia épica, tú serías…', ['El héroe', 'El antihéroe', 'El estratega', 'El apoyo clave', 'El caos necesario']],
    ['¿Qué te llama más?', ['Dragones', 'Bosques y bestias', 'Ciudades y política', 'Ruinas antiguas', 'Mundos oscuros']],
  ]},
  { t: 'Cierre clave', p: [
    ['Si tu personaje tuviera un lema, sería…', ['“La fuerza lo es todo”', '“Nada es blanco o negro”', '“Protege a los tuyos”', '“El conocimiento es poder”', '“Vive rápido”']],
    ['¿Qué te dolería más perder?', ['Tu libertad', 'Tus amigos', 'Tu propósito', 'Tu reputación', 'Tu vida cómoda']],
  ]},
];
window.TEST_PREGUNTAS = window.TEST_SECCIONES.flatMap(s => s.p);
window.LETRAS = 'ABCDEF';
