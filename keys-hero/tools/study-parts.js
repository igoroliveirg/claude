// Accompaniment plans for the charts without an external performance.
// These are teaching arrangements, never a substitute vocal or a transcription.
// Pattern, General MIDI program (zero-based), bass entry, drum entry, second
// keyboard. Entry numbers count complete bars to leave out. Infinity means tacet.
const plans = new Map();
function plan(pattern, program, bassBar, drumBar, layer, songs) {
  for (const id of songs.split(/\s+/)) {
    if (plans.has(id)) throw Error('Duplicate part plan for ' + id);
    plans.set(id, { pattern, program, bassBar, drumBar, layer });
  }
}

// Brazilian pop, rock, reggae and acoustic duets
plan('broken', 0, 4, 12, 48, 'epitafio');
plan('ska', 27, 0, 0, 16, 'sonifera-ilha');
plan('rock', 27, 1, 0, 18, 'oculos');
plan('pulse', 27, 4, 4, 4, 'ainda-gosto-dela');
plan('pick', 25, 4, 12, 27, 'so-os-loucos-sabem');
plan('sway', 24, 4, 8, 4, 'ceu-azul');
plan('rock', 29, 2, 2, 27, 'proibida-pra-mim');
plan('funk', 28, 0, 0, 7, 'na-moral');
plan('broken', 0, 8, 8, 27, 'so-hoje');
plan('rock', 30, 4, 4, 26, 'um-minuto-para-o-fim-do-mundo');
plan('rock', 29, 0, 0, 18, 'me-adora');
plan('pick', 25, 8, 16, 0, 'equalize');
plan('sway', 24, 0, 4, 4, 'ai-ai-ai');
plan('sway', 25, 4, 12, 5, 'boa-sorte');
plan('latin', 4, 0, 2, 27, 'maldivas');
plan('soul', 5, 4, 8, 89, 'meu-talisma');
plan('ska', 24, 4, 4, 4, 'meu-abrigo');
plan('pick', 24, 8, 24, 0, 'trevo-tu');
plan('broken', 4, 4, 16, 48, 'amei-te-ver');
plan('sway', 25, 2, 4, 27, 'o-sol-vitor-kley');
plan('pulse', 81, 4, 8, 89, 'idiota-jao');
plan('funk', 4, 2, 4, 28, 'a-cor-e-rosa');
plan('pick', 25, 2, 8, 4, 'all-star-nando-reis');
plan('pick', 24, 4, 16, 48, 'por-onde-andei');
plan('strum', 25, 4, 8, 0, 'relicario');
plan('axe', 27, 0, 0, 61, 'diga-que-valeu');
plan('axe', 28, 2, 0, 62, 'largadinho');
plan('reggae', 27, 2, 4, 16, 'quero-ser-feliz-tambem');
plan('reggae', 17, 0, 2, 27, 'girassol-cidade-negra');
plan('reggae', 25, 4, 4, 4, 'outra-vida-armandinho');
plan('reggae', 24, 4, 8, 16, 'desenho-de-deus');
plan('reggae', 4, 0, 0, 27, 'seja-para-mim');
plan('reggae', 28, 0, 4, 18, 'regueiros-guerreiros');
plan('ska', 24, 0, 0, 17, 'sorri-sou-rei');
plan('latin', 12, 2, 2, 81, 'envolver-anitta');
plan('latin', 81, 0, 0, 61, 'ko-pabllo-vittar');
plan('pulse', 5, 4, 4, 26, 'hoje-eu-quero-sair-so');

// Worship. Stagger the choir/strings and rhythm section across the form.
plan('broken', 0, 8, 16, 48, 'ressuscita-me acalma-o-meu-coracao');
plan('hymn', 0, 8, 24, 49, 'sonda-me-usa-me preciso-de-ti');
plan('hymn', 1, 4, 16, 52, 'consagracao-aline-barros');
plan('rock', 27, 0, 4, 18, 'uma-nova-historia');
plan('pulse', 0, 8, 16, 89, 'galileu');
plan('pick', 25, 8, 12, 0, 'todas-as-coisas-fernandinho');
plan('hymn', 4, 4, 8, 48, 'manancial-diante-do-trono');
plan('broken', 0, 16, 24, 89, 'lugar-secreto');
plan('pulse', 27, 8, 16, 49, 'atos-2');
plan('hymn', 0, 12, 20, 48, 'raridade');
plan('pick', 25, 12, 20, 48, 'arde-outra-vez');
plan('broken', 0, 4, 12, 49, 'bencaos-que-nao-tem-fim');
plan('broken', 4, 12, 24, 48, 'aquieta-minh-alma');
plan('pulse', 4, 8, 12, 48, 'faz-chover');
plan('hymn', 0, 16, 24, 89, 'me-atraiu');

// Sertanejo, samba, pagode and forró
plan('country', 25, 2, 4, 21, 'borboletas');
plan('guarania', 24, 56, 56, 48, 'a-flor-e-o-beija-flor');
plan('pick', 25, 4, 8, 21, 'infiel');
plan('strum', 25, 4, 4, 21, 'supera');
plan('broken', 0, 4, 12, 25, 'diz-pra-mim');
plan('country', 25, 0, 2, 27, 'meteoro');
plan('strum', 24, 2, 8, 21, 'dez-por-cento');
plan('pick', 25, 8, 16, 48, 'pra-voce-paula-fernandes');
plan('pick', 24, 8, 32, 25, 'tocando-em-frente');
plan('country', 25, 4, Infinity, 24, 'chico-mineiro');
plan('country', 25, 0, 0, 21, 'os-anjos-cantam');
plan('strum', 25, 2, 4, 21, 'na-hora-da-raiva');
plan('pick', 24, 4, 6, 21, 'termina-comigo-antes');
plan('broken', 0, 4, 8, 48, 'te-esperando');
plan('samba', 24, 0, 0, 105, 'deixa-a-vida-me-levar');
plan('samba', 105, 0, 2, 24, 'coisinha-do-pai');
plan('pagode', 24, 4, 8, 4, 'a-carta-exaltasamba');
plan('pagode', 25, 2, 4, 48, 'ta-escrito');
plan('pagode', 24, 4, 4, 65, 'e-tarde-demais');
plan('samba', 24, 0, 4, 21, 'meu-lugar');
plan('pagode', 4, 4, 8, 24, 'tudo-mudou-belo');
plan('samba', 105, 0, 0, 61, 'assim-voce-mata-o-papai');
plan('pagode', 24, 8, 8, 48, 'melhor-eu-ir');
plan('pagode', 25, 2, 2, 105, 'lancinho');
plan('samba', 24, 4, 4, 105, 'a-amizade');
plan('samba', 25, 0, 0, 24, 'vacilao');
plan('baiao', 24, 2, 4, 21, 'la-belle-de-jour');
plan('baiao', 21, 0, 0, 25, 'camarote');
plan('baiao', 21, 0, 2, 24, 'olha-pro-ceu');

// Instrumental studies and pop
plan('swing', 0, 0, 0, 26, 'cool-blues');
plan('broken', 0, 4, 4, 48, 'progressao-royal-road');
plan('soul', 4, 0, 0, 11, 'progressao-lofi-ii-v-i-vi');
plan('soul', 5, 0, 2, 16, 'progressao-neo-soul-descendente');
plan('strum', 24, 4, 8, 25, 'cadencia-andaluza');
plan('pulse', 89, 0, 0, 81, 'running-up-that-hill-kate-bush');
plan('latin', 0, 0, 0, 61, 'havana-camila-cabello');
plan('pick', 25, 8, Infinity, 0, 'hurt-johnny-cash');
module.exports = plans;
