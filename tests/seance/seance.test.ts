// Une séance complète dans un vrai navigateur, sur la version construite et avec le pack de démonstration :
// import, personnages, écran des joueurs, combat, événement, hors ligne, export, puis restauration sur un poste vierge.
// Toute erreur de la console, blocage par la règle de sécurité compris, fait échouer le test.
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { afterAll, beforeAll, expect, it } from 'vitest';

let serveur: PreviewServer;
let navigateur: Browser;
let adresse: string;
const erreurs: string[] = [];

beforeAll(async () => {
  serveur = await preview({ preview: { port: 0, host: '127.0.0.1' } });
  adresse = serveur.resolvedUrls!.local[0];
  navigateur = await chromium.launch();
});
afterAll(async () => { await navigateur?.close(); await serveur?.close(); });

async function pack() {
  const zip = new JSZip();
  zip.file('aventure.json', readFileSync('exemples/pack-demo/aventure.json'));
  return { name: 'pack-demo.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({ type: 'nodebuffer' }) };
}

/** Une seconde de silence, en WAV. */
function musique(titre = 'Cave humide') {
  const donnees = 16000;
  const b = Buffer.alloc(44 + donnees);
  b.write('RIFF', 0); b.writeUInt32LE(36 + donnees, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(donnees, 40);
  return { name: `${titre}.wav`, mimeType: 'audio/wav', buffer: b };
}

/** Un seul pixel, en PNG. */
const image = { name: 'escalier.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };

/** Un poste neuf : aucun pack, aucune partie. */
async function poste(): Promise<{ contexte: BrowserContext; page: Page }> {
  const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 800 } });
  contexte.setDefaultTimeout(10_000);
  contexte.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  contexte.on('weberror', (e) => erreurs.push(e.error().message));
  const page = await contexte.newPage();
  await page.goto(adresse);
  await page.getByLabel('Fichier du pack').setInputFiles(await pack());
  await page.getByRole('button', { name: 'Nouvelle partie' }).waitFor();
  return { contexte, page };
}

const menu = (page: Page, nom: string) => page.locator('.barre-icones').getByRole('button', { name: nom, exact: true }).click();

/** Montre l'illustration de l'étape aux joueurs, ou sa carte si elle n'a pas d'image. */
const montrer = (page: Page) => page.locator('.haut-etape').getByRole('button', { name: /^Afficher/ }).click();

/** Le menu et la colonne des étapes sont ouverts à l'ouverture d'une partie. */
const menuOuvert = async (page: Page) => {
  await page.getByRole('button', { name: 'Fermer le menu' }).waitFor();
  await page.locator('.barre-icones').waitFor();
  await page.locator('.colonne-etapes').waitFor();
};

it('mène une séance du pack à la restauration', async () => {
  const { contexte, page } = await poste();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Nom de l’aventure').fill('Séance d’essai');
  await page.getByRole('button', { name: 'Créer et ouvrir' }).click();

  // Le groupe
  await menuOuvert(page);
  await menu(page, 'Joueurs');
  for (const [nom, joueur] of [['Aria', 'Léa'], ['Bram', 'Tom']]) {
    await page.getByRole('button', { name: 'Ajouter un personnage' }).click();
    const fiche = page.getByRole('form', { name: 'Nouveau personnage' });
    await fiche.getByLabel('Personnage').fill(nom);
    await fiche.getByLabel('Joué par').fill(joueur);
    if (nom === 'Aria') {
      await fiche.getByLabel('Race').selectOption('Elfe');
      await fiche.getByLabel('Ajouter une langue').selectOption('Draconique');
      await fiche.getByLabel('Fichier du portrait').setInputFiles(image);
      await page.getByRole('button', { name: 'Utiliser ce portrait' }).click();
      await page.getByRole('dialog').waitFor({ state: 'detached' });
    }
    await fiche.getByLabel('PV max').fill('10');
    await fiche.getByLabel('CA', { exact: false }).last().fill('14');
    await fiche.getByRole('button', { name: 'Ajouter au groupe' }).click();
    await page.getByRole('button', { name: nom, exact: true }).waitFor();
  }

  await page.getByRole('region', { name: 'Langues du groupe' }).getByText('Draconique').waitFor();
  expect(await page.locator('.groupe .avatar-image').count()).toBe(1);

  // Une musique du MJ, qui doit jouer malgré la règle de sécurité
  await menu(page, 'Musiques et illustrations');
  await page.getByRole('tab', { name: 'Musiques' }).click();
  await page.getByRole('region', { name: 'Musiques : Spécifique' }).locator('input[type=file]').setInputFiles(musique());
  await page.getByRole('region', { name: 'Musiques : Aventure' }).locator('input[type=file]').setInputFiles([musique('Départ'), musique('Voyage')]);
  await page.getByText('Voyage.wav · 0:01').waitFor();
  await page.getByRole('button', { name: 'Écouter : Cave humide' }).first().click();
  const enLecture = page.getByRole('region', { name: 'Lecture en cours' });
  await expect.poll(() => enLecture.innerText()).toMatch(/en cours de lecture\s+Cave humide\s+Cave humide\.wav · 0:01/i);
  await page.getByRole('button', { name: 'Pause : Cave humide' }).first().click();
  await expect.poll(() => enLecture.innerText()).toMatch(/en pause/i);
  // Une liste passe d'un morceau à l'autre, puis recommence
  await page.getByRole('button', { name: 'Écouter : Départ' }).click();
  for (const titre of ['Voyage', 'Départ', 'Voyage']) await enLecture.getByText(titre, { exact: true }).waitFor();
  // La seule commande de lecture est dans le menu de gauche, sur tous les écrans
  const commandes = page.getByRole('group', { name: 'Musique', exact: true });
  await commandes.getByRole('button', { name: /^Pause/ }).click();
  await expect.poll(() => enLecture.innerText()).toMatch(/en pause/i);
  // Modifier puis enregistrer referme le formulaire ; une sélection se supprime d'un coup
  const aventures = page.getByRole('region', { name: 'Musiques : Aventure' });
  await aventures.locator('input[type=file]').setInputFiles([musique('Essai 1'), musique('Essai 2')]);
  await page.getByRole('button', { name: 'Modifier : Essai 1' }).click();
  const formulaire = page.getByRole('form', { name: 'Modifier : Essai 1' });
  await formulaire.getByLabel('Nom').fill('Essai renommé');
  await formulaire.getByLabel('Type').selectOption('combat');
  await formulaire.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('region', { name: 'Musiques : Combat' }).getByText('Essai renommé', { exact: true }).waitFor();
  expect(await page.locator('.morceau-detail').count()).toBe(0);
  // Tout un type coché d'un clic, puis déplacé, puis supprimé
  const selection = page.getByRole('group', { name: 'Titres sélectionnés' });
  await page.getByLabel('Sélectionner : Essai 2').check();
  await page.getByLabel('Tout sélectionner : Combat').check();
  await selection.getByText('2 titres sélectionnés').waitFor();
  await selection.getByLabel('Changer le type').selectOption('inquietante');
  await expect.poll(() => page.getByRole('region', { name: 'Musiques : Inquiétante' }).locator('.morceau').count()).toBe(2);
  expect(await selection.count()).toBe(0);
  await page.getByLabel('Tout sélectionner : Inquiétante').check();
  await selection.getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect.poll(() => page.locator('.morceau').count()).toBe(3);
  // Le premier lieu a sa musique à lui
  await page.getByRole('tab', { name: 'Étapes' }).click();
  await page.getByLabel(/^Musique par défaut.*L’escalier/).selectOption('Cave humide');
  // Et une image, pour la première étape
  await page.getByRole('button', { name: /^Changer l’illustration.*L’escalier/ }).click();
  await page.locator('input[type=file][accept*="image"]').setInputFiles(image);
  await page.getByRole('button', { name: 'Utiliser cette image' }).click();

  // L'écran des joueurs ne suit pas l'étape du MJ : c'est le bouton de l'en-tête qui montre l'illustration
  await menu(page, 'Storyboard');
  const [joueurs] = await Promise.all([contexte.waitForEvent('page'), page.getByRole('button', { name: 'Ouvrir l’écran joueurs' }).click()]);
  await page.getByRole('button', { name: 'Suivante' }).click();
  await page.getByRole('button', { name: 'Afficher l’illustration' }).waitFor();
  await commandes.getByRole('button', { name: 'Lecture : Cave humide' }).click();
  await commandes.getByRole('button', { name: 'Pause : Cave humide' }).waitFor();
  await commandes.getByLabel('Choisir la musique').selectOption('aventure');
  await commandes.getByRole('button', { name: /^Pause : (Départ|Voyage)$/ }).waitFor();
  await commandes.getByRole('button', { name: /^Pause/ }).click();
  expect(await joueurs.getByText('L’escalier').count()).toBe(0);
  await montrer(page);
  await joueurs.getByText('L’escalier').first().waitFor();
  await expect.poll(() => joueurs.locator('img[data-pointeur]').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1);
  await page.getByRole('button', { name: 'Suivante' }).click();
  await montrer(page);
  await joueurs.getByText('Le nid').first().waitFor();

  // Le combat : trois rats à 7 PV, 25 PX chacun
  await menu(page, 'Combat');
  await page.getByRole('button', { name: 'Préparer le combat : Le nid' }).click();
  await page.getByLabel('Initiative de Aria').fill('30');
  await page.getByLabel('Initiative de Bram').fill('29');
  // Le jet de surprise coche les cases, que le MJ peut corriger ; un détour par le storyboard ne perd rien
  await page.getByRole('button', { name: 'Lancer la surprise' }).click();
  await page.getByRole('button', { name: 'Relancer la surprise' }).waitFor();
  await page.getByLabel('Aria est surpris').uncheck();
  await page.getByLabel('Bram est surpris').check();
  await page.getByRole('button', { name: 'Retour au storyboard' }).click();
  await page.getByRole('button', { name: 'Ouvrir le plateau' }).click();
  expect(await page.getByLabel('Initiative de Aria').inputValue()).toBe('30');
  expect(await page.getByLabel('Bram est surpris').isChecked()).toBe(true);
  await page.getByRole('button', { name: 'Commencer le combat' }).click();
  const tour = page.locator('.combat-tete h1');
  await expect.poll(() => tour.innerText()).toContain('au tour de Aria');
  await page.getByRole('button', { name: 'Tour suivant' }).click();
  await expect.poll(() => tour.innerText()).toContain('au tour de Ra');
  // Le volume se règle depuis le combat ; un détour par le storyboard revient au même tour
  await page.getByLabel('Volume', { exact: true }).fill('0.3');
  await page.getByRole('button', { name: 'Retour au storyboard' }).click();
  expect(await page.getByLabel('Volume', { exact: true }).inputValue()).toBe('0.3');
  await page.getByRole('button', { name: 'Ouvrir le plateau' }).click();
  await expect.poll(() => tour.innerText()).toContain('au tour de Ra');
  // La fiche du bestiaire s'ouvre depuis le combat ; au retour, la saisie en cours est toujours là et le tour n'a pas bougé
  const saisie = page.locator('.combat-fiche.joue .combat-actions input').first();
  await saisie.fill('4');
  await page.getByRole('button', { name: 'Ouvrir la fiche du bestiaire : Rat géant' }).first().click();
  await page.getByRole('heading', { name: 'Rat géant', level: 1 }).waitFor();
  await page.getByText('Dans ce combat').waitFor();
  await page.locator('.pnj-rang[aria-current=true]').focus();
  await page.keyboard.press('Backquote');
  await page.getByRole('button', { name: 'Revenir au combat' }).click();
  expect(await saisie.inputValue()).toBe('4');
  await expect.poll(() => tour.innerText()).toContain('au tour de Ra');
  await saisie.fill('');
  // Le groupe fuit, puis revient : les rats sont toujours là
  await page.getByRole('button', { name: 'Terminer le combat' }).click();
  await page.getByRole('button', { name: 'Le groupe a fui' }).click();
  await page.getByRole('button', { name: 'Terminer sans PX' }).click();
  // La fin du combat ramène à son étape ; le bilan reste dans le menu Combat
  await page.getByRole('heading', { name: 'Le nid' }).first().waitFor();
  await page.getByRole('group', { name: 'Musique', exact: true }).waitFor();
  await menu(page, 'Combat');
  await expect.poll(() => tour.innerText()).toContain('Combat interrompu');
  await page.getByRole('button', { name: 'Reprendre le combat' }).click();
  await page.getByLabel('Initiative de Aria').fill('30');
  await page.getByLabel('Initiative de Bram').fill('29');
  await page.getByRole('button', { name: 'Commencer le combat' }).click();
  await expect.poll(() => tour.innerText()).toContain('au tour de Aria');
  for (const rat of ['Ra', 'Rb', 'Rc']) {
    await page.getByTitle(`Voir la fiche de ${rat}`, { exact: true }).click();
    await page.getByLabel(`Points de vie à retirer ou à rendre à ${rat}`).fill('7');
    await page.getByRole('button', { name: 'Dégâts' }).first().click();
  }
  // Le portrait d'Aria est sur son pion, chez le MJ
  expect(await page.locator('.combat-plateau .pion-visage').count()).toBe(1);
  // Le dernier est assommé : à part des tués, mêmes PX, et son état s'écrit sous son pion
  await page.getByRole('button', { name: 'Assommé', exact: true }).click();
  await expect.poll(() => page.locator('.etat-pion').allTextContents().then((l) => l.join())).toContain('Assommé');
  await page.getByRole('button', { name: 'Terminer le combat' }).click();
  await page.getByRole('button', { name: 'Terminer et donner 75 PX' }).click();
  await page.getByRole('heading', { name: 'Le nid' }).first().waitFor();
  await page.getByRole('group', { name: 'Musique', exact: true }).waitFor();
  await menu(page, 'Combat');
  await expect.poll(() => page.getByLabel('Bilan du combat').innerText()).toMatch(/2\s*sur 3[^]*Assommés\s*1/i);
  // Depuis le plateau de l'étape, des renforts peuvent arriver : la préparation s'ouvre, et s'abandonne sans rien changer
  await menu(page, 'Storyboard');
  await page.getByRole('button', { name: 'Ouvrir le plateau' }).click();
  // La fiche d'une zone s'ouvre par son nom dans la liste, sans changer son statut
  const lues = page.locator('.colonne-etapes');
  await page.locator('.plateau-zone').getByRole('button', { name: 'L’escalier', exact: true }).click();
  await page.getByRole('heading', { name: 'L’escalier' }).first().waitFor();
  const points = () => lues.locator('.arbre .point').evaluateAll((l) => l.map((x) => x.className).join());
  const avant = await points();
  await page.getByRole('button', { name: 'Ouvrir le plateau' }).click();
  await page.locator('.plateau-zone').getByRole('button', { name: 'Le nid', exact: true }).click();
  await page.getByRole('heading', { name: 'Le nid' }).first().waitFor();
  expect(await points()).toBe(avant);
  await page.getByRole('button', { name: 'Ouvrir le plateau' }).click();
  await page.getByRole('button', { name: 'Renforts', exact: true }).click();
  await page.getByRole('heading', { name: 'Des renforts arrivent' }).waitFor();
  await page.getByRole('button', { name: '+ Ajouter un combattant' }).waitFor();
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();

  // Un événement clef termine la quête et donne 50 PX à chacun
  await menu(page, 'Quêtes');
  await page.getByRole('checkbox', { name: /Nid détruit/ }).check();
  const px = page.locator('.pill-px');
  await expect.poll(() => px.innerText()).toContain('175');
  const gains = page.getByLabel('PX gagnés');
  await expect.poll(() => gains.innerText()).toMatch(/Nid détruit[^]*\+50 PX[^]*Combat[^]*× 3, 25 PX chacun/);
  // Des PX donnés par erreur se retirent, après confirmation ; un événement se décoche
  await page.getByLabel('PX à ajouter à chaque personnage').fill('500');
  await page.getByLabel('Motif des PX').fill('Trésor');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await gains.getByRole('button', { name: 'Retirer : Trésor, 500 PX' }).click();
  expect(await gains.getByRole('button', { name: /^Retirer/ }).count()).toBe(1);
  await page.getByRole('dialog').getByRole('button', { name: 'Retirer' }).click();
  await expect.poll(() => gains.innerText()).not.toContain('Trésor');
  await expect.poll(() => px.innerText()).toContain('175');

  // « À venir » est replié à chaque ouverture du menu, même sans événement à cocher dans l'étape
  const aVenir = page.locator('.suivi-colonne details', { hasText: 'À venir' });
  const minerai = aVenir.getByRole('checkbox', { name: /du minerai/ });
  await menu(page, 'Journal');
  await menu(page, 'Quêtes');
  await aVenir.waitFor();
  expect(await minerai.isVisible()).toBe(false);
  await aVenir.locator('summary').click();
  await minerai.waitFor();
  await menu(page, 'Journal');
  await menu(page, 'Quêtes');
  await aVenir.waitFor();
  expect(await minerai.isVisible()).toBe(false);

  // Deux potions dans l'inventaire : Aria en prend une et la boit
  await menu(page, 'Inventaire');
  await page.getByRole('button', { name: '+ Ajouter un objet' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Potion de vol');
  // Choix de l'image abandonné : le navigateur envoie « cancel » depuis le champ, la saisie doit rester ouverte
  await page.locator('dialog input[type=file]').dispatchEvent('cancel', { bubbles: true });
  await page.getByLabel(/^Valeur en po/).fill('90');
  await page.getByLabel('Nombre').fill('2');
  await page.getByRole('button', { name: 'Bleu' }).click();
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await page.getByRole('button', { name: /^Potion de vol/ }).click();
  await expect.poll(() => page.locator('.inv-objet.ouvert').innerText()).toContain('180 en tout');
  await page.getByRole('button', { name: 'Donner une Potion de vol à Aria' }).click();
  await page.getByRole('button', { name: 'Aria boit une Potion de vol' }).click();
  await expect.poll(() => page.getByRole('button', { name: /^Potion de vol/ }).innerText()).toContain('×1');

  // Sans internet, l'application se rouvre où elle en était
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForTimeout(600); // enregistrement regroupé de la partie
  await contexte.setOffline(true);
  await page.reload();
  await expect.poll(() => px.innerText()).toContain('175');
  await contexte.setOffline(false);

  // Le village : la carte se dévoile quartier par quartier, un clic ouvre un lieu, le marchand vend et rachète
  await menuOuvert(page);
  await menu(page, 'Storyboard');
  await page.getByRole('button', { name: 'Suivante' }).click();
  await montrer(page);
  await joueurs.getByText('Le pont').first().waitFor();
  expect(await joueurs.getByText('La forge').count()).toBe(0);
  // Contexte et chapitre d'abord, réservés au MJ ; la page de l'étape est l'onglet « L'histoire »
  await page.getByText('Le hameau vit de sa forge.').waitFor();
  expect(await page.getByText('Un vieux pont de pierre.').count()).toBe(0);
  await page.getByRole('button', { name: 'Le chapitre', exact: true }).click();
  await page.getByText('Faire connaissance avec les habitants.').waitFor();
  await page.getByRole('button', { name: 'L’histoire', exact: true }).click();
  await page.getByText('Un vieux pont de pierre.').waitFor();
  expect(await joueurs.getByText('Le hameau vit').count()).toBe(0);
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  await page.getByRole('button', { name: 'Dévoiler La forge' }).click();
  await joueurs.getByText('La forge').first().waitFor();
  // Un quartier agrandi chez les joueurs, puis toute la carte
  // Le portrait d'Aria est aussi sur son pion chez les joueurs
  await expect.poll(() => joueurs.locator('.pion-visage').count()).toBe(1);
  const cadre = () => joueurs.locator('svg[aria-label="Carte explorée"]').getAttribute('viewBox');
  const entier = await cadre();
  await page.getByRole('button', { name: 'Centrer La forge chez les joueurs' }).click();
  await expect.poll(cadre).not.toBe(entier);
  await page.getByRole('button', { name: 'Centrer La forge chez les joueurs' }).click();
  await expect.poll(cadre).toBe(entier);
  await page.locator('.lien-quartier', { hasText: 'La forge' }).click();
  await page.getByRole('button', { name: 'Boutique', exact: true }).click();
  await page.getByRole('button', { name: 'Afficher la liste aux joueurs' }).click();
  await joueurs.getByText('10 en stock').waitFor();
  await page.getByRole('button', { name: /^Prix : Épée courte/ }).click();
  await page.getByLabel('Prix : Épée courte').fill('8');
  await page.keyboard.press('Enter');
  await joueurs.getByText('8 po').waitFor();
  await page.getByRole('button', { name: 'Vendre : Épée courte' }).click();
  await page.getByRole('button', { name: 'Vendre pour 8 po' }).click();
  await joueurs.getByText('1 en stock').waitFor();
  await expect.poll(() => page.locator('.boutique-marchand').innerText()).toContain('28 po');
  expect(await joueurs.locator('body').innerText()).not.toContain('28 po');
  // La règle d'un article est au MJ seul ; une trousse achetée se répartit et se décompte
  await page.getByRole('button', { name: 'Trousse de soins', exact: true }).click();
  await page.getByText('Stabilise une créature').waitFor();
  expect(await joueurs.locator('body').innerText()).not.toContain('Stabilise une créature');
  await page.getByRole('button', { name: 'Vendre : Trousse de soins' }).click();
  await page.getByRole('button', { name: 'Vendre pour 1 po' }).click();
  await menu(page, 'Inventaire');
  const potions = page.getByRole('region', { name: 'Potions' });
  await potions.getByRole('button', { name: /Trousse de soins/ }).click();
  await potions.getByRole('button', { name: 'Donner une Trousse de soins à Aria' }).click();
  await potions.getByRole('button', { name: 'Aria utilise une Trousse de soins' }).click();
  await potions.getByText('9 sur 10 utilisations').waitFor();
  await menu(page, 'Storyboard');
  await page.getByRole('button', { name: 'Boutique', exact: true }).click();
  await page.getByRole('button', { name: 'Annuler : Trousse de soins' }).click();
  await page.getByLabel('Objet à racheter').fill('Clous');
  await page.getByLabel('Prix de rachat').fill('2 po');
  await page.getByRole('button', { name: 'Racheter', exact: true }).click();
  await expect.poll(() => page.locator('.boutique-marchand').innerText()).toContain('26 po');
  await menu(page, 'Storyboard');
  await page.getByRole('button', { name: 'Cacher la colonne de droite' }).click();
  expect(await page.locator('.cote').isVisible()).toBe(false);
  await page.getByRole('button', { name: 'Afficher la colonne de droite' }).click();
  await page.locator('.cote').waitFor();
  await menu(page, 'PNJ');
  await page.locator('.pnj-rang', { hasText: 'Le meunier' }).click();
  await page.getByLabel('Situation de Le meunier').selectOption('captif');
  expect(await page.locator('.pnj-rang', { hasText: 'Le meunier' }).innerText()).toContain('Rencontré · Captif');
  await page.getByText('Fléau, +1, 1d6 contondants').waitFor();
  // À révéler : la liste rangée par le MJ part avec la copie
  const revele = page.locator('.revele');
  await revele.getByRole('button', { name: 'Organiser' }).click();
  await revele.getByLabel('Nom du groupe 1').fill('Sa bague');
  await revele.getByRole('button', { name: '+ Ajouter une info' }).click();
  await revele.getByLabel('Info 2 du groupe Sa bague').fill('Elle brille la nuit.');
  await revele.getByLabel('Info 2 du groupe Sa bague').evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(5, 11));
  await revele.getByRole('button', { name: 'Bleu' }).click();
  await revele.getByRole('button', { name: 'Monter l’info 2' }).click();
  await revele.getByRole('button', { name: 'Enregistrer' }).click();
  await revele.getByRole('checkbox').first().check();
  // Fiche réécrite et sections déplacées : pour ce PNJ seulement, et elles partent avec la copie
  await page.getByRole('button', { name: 'Modifier la description' }).click();
  await page.locator('.pnj-presentation textarea').fill('Un homme **bourru**.');
  await page.locator('.pnj-presentation').getByRole('button', { name: 'Enregistrer' }).click();
  // Note mise en couleur : la marque à la saisie, la couleur à la lecture
  await page.getByRole('button', { name: /^Écrire : Notes sur/ }).click();
  const note = page.getByRole('textbox', { name: /^Notes sur/ });
  await note.fill('Craint Klarg');
  await note.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(7, 12));
  await page.locator('.note-libre').getByRole('button', { name: 'Rouge' }).click();
  await expect.poll(() => note.inputValue()).toBe('Craint {rouge:Klarg}');
  await page.getByPlaceholder('Rechercher un PNJ').click();
  await page.locator('.note-lue .mot-rouge', { hasText: 'Klarg' }).waitFor();
  await page.getByRole('button', { name: 'Ajouter un dialogue' }).click();
  await page.getByLabel('Situation 1').fill('À l’accueil');
  await page.getByPlaceholder('Ce qu’il dit').fill('Encore des curieux !');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  // Réplique cochée, puis corrigée : elle reste cochée, et la coche part avec la copie
  await page.locator('.pnj-replique').getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Modifier les dialogues' }).click();
  await page.getByPlaceholder('Ce qu’il dit').fill('Encore des curieux, tiens !');
  await page.getByPlaceholder('Ce qu’il dit').evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(11, 18));
  await page.locator('.lire').getByRole('button', { name: 'Violet' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.getByRole('button', { name: 'Déplacer les sections' }).click();
  await page.getByRole('button', { name: 'Passer Notes MJ à gauche' }).click();
  await page.getByRole('button', { name: 'Monter Notes MJ' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  const colonne = (p: typeof page) => p.locator('.pnj-colonne').first().locator('h2').allInnerTexts();
  await expect.poll(() => colonne(page)).toEqual(['Notes MJ', 'Dialogues', 'Comment le jouer']);
  await page.locator('.pnj-rang', { hasText: 'La forgeronne' }).click();
  await expect.poll(() => colonne(page)).not.toContain('Notes MJ');
  await page.locator('.pnj-rang', { hasText: 'Le meunier' }).click();
  // Cacher une section se fait seulement dans « Déplacer les sections » ; elle quitte alors la fiche, titre compris
  expect(await page.getByRole('button', { name: /^Cacher la section/ }).count()).toBe(0);
  await page.getByRole('button', { name: 'Déplacer les sections' }).click();
  await page.getByRole('button', { name: 'Cacher la section Description' }).click();
  await page.getByRole('button', { name: 'Cacher la section Comment le jouer' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect.poll(() => colonne(page)).toEqual(['Notes MJ', 'Dialogues']);
  expect(await page.getByText('Un homme bourru.').count()).toBe(0);
  await page.getByRole('button', { name: 'Déplacer les sections' }).click();
  await page.getByRole('button', { name: 'Afficher la section Description' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.getByText('Un homme bourru.').waitFor();
  // Bestiaire : texte réécrit, section déplacée, une autre cachée ; tout part avec la copie
  await menu(page, 'Bestiaire');
  await page.getByRole('button', { name: 'Modifier la description' }).click();
  await page.locator('.bete-presentation textarea').fill('Une bête **rusée**.');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.getByRole('button', { name: 'Déplacer les sections' }).click();
  await page.getByRole('button', { name: 'Cacher la section À son tour' }).click();
  await page.getByRole('button', { name: 'Passer Capacités spéciales à gauche' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await menu(page, 'PNJ');
  // PNJ du lieu : un seul bouton les montre à côté de l'illustration et sur la carte, sans le nom de ceux qui sont « Inconnu » ; un compagnon suit le groupe, avec ses initiales
  await page.getByLabel('Situation de Le meunier').selectOption('avec-le-groupe');
  await menu(page, 'Storyboard');
  await page.getByRole('heading', { name: 'PNJ présents' }).waitFor();
  expect(await page.getByText('Dialogues et informations à révéler').count()).toBe(0);
  await page.getByRole('button', { name: 'Montrer La forgeronne' }).click();
  await page.locator('.segment-plein').getByRole('button', { name: 'Carte', exact: true }).click();
  await expect.poll(() => joueurs.locator('.visage').count()).toBe(2);
  await expect.poll(() => joueurs.locator('svg[aria-label="Carte explorée"] text').allTextContents()).toContain('LM');
  expect(await joueurs.locator('svg').allTextContents().then((t) => t.join())).not.toMatch(/forgeronne/i);
  await page.getByRole('button', { name: 'Village', exact: true }).click();
  await page.locator('.plateau-onglets').getByRole('button', { name: /^PNJ/ }).click();
  await page.getByRole('button', { name: /^Cacher/ }).first().click();
  await expect.poll(() => joueurs.locator('.visage').count()).toBe(1);
  await menu(page, 'PNJ');
  // Quête confiée depuis la fiche : ce qu'elle entraîne est annoncé, puis le bouton laisse place au statut
  await page.locator('.pnj-rang', { hasText: 'La forgeronne' }).click();
  await page.getByText('Coche « Mission acceptée : du minerai » : Carte du filon dans l’inventaire').waitFor();
  await page.getByRole('button', { name: 'Attribuer la quête Trouver du minerai' }).click();
  await page.locator('.pnj-quete').getByRole('button', { name: 'En cours' }).waitFor();
  await page.getByRole('button', { name: 'Statut', exact: true }).click();
  await page.getByRole('button', { name: 'Factions', exact: true }).click();
  await page.getByText('Des artisans qui s’entraident.').waitFor();
  await page.getByText('Elle cache un trésor.').waitFor();
  await page.getByText('niveau 5 minimum').waitFor();
  await page.getByText('Maître, 2e rang sur 2').waitFor();
  // Faction : texte réécrit, section déplacée, autre cachée ; tout part avec la copie
  await page.getByRole('button', { name: 'Modifier « À dire »' }).click();
  await page.locator('.lire textarea').fill('La guilde **veille**.');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await page.getByText('« La guilde veille. »').waitFor();
  await page.getByRole('button', { name: 'Déplacer les sections' }).click();
  await page.getByRole('button', { name: 'Passer Ses rangs à gauche' }).click();
  await page.getByRole('button', { name: 'Cacher la section À garder secret' }).click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect.poll(() => page.getByText('Elle cache un trésor.').count()).toBe(0);
  await page.waitForTimeout(600); // enregistrement regroupé de la partie

  // La copie complète, restaurée sur un autre poste
  await menu(page, 'Journal');
  const [copie] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Clore la séance et exporter' }).click()]);
  const chemin = join(tmpdir(), `seance-${Date.now()}.sbdm`);
  await copie.saveAs(chemin);

  const { page: autre } = await poste();
  await autre.getByLabel('Fichier de sauvegarde').setInputFiles(chemin);
  await expect.poll(() => autre.locator('.pill-px').innerText()).toContain('175');
  await menuOuvert(autre);
  await menu(autre, 'Joueurs');
  await autre.getByRole('button', { name: 'Aria', exact: true }).waitFor();
  await expect.poll(() => autre.locator('.groupe .avatar-image').count()).toBe(1);
  await menu(autre, 'Musiques et illustrations');
  await expect.poll(() => autre.getByLabel(/^Musique par défaut.*L’escalier/).locator('option:checked').innerText()).toBe('Cave humide');
  await expect.poll(() => autre.getByRole('button', { name: /^Changer l’illustration.*L’escalier/ }).locator('img').count()).toBe(1);
  await autre.getByRole('tab', { name: 'Musiques' }).click();
  await autre.getByRole('button', { name: 'Écouter : Cave humide' }).first().waitFor();
  await menu(autre, 'PNJ');
  await autre.locator('.pnj-rang', { hasText: 'Le meunier' }).click();
  await expect.poll(() => autre.locator('.revele').innerText()).toMatch(/2 sur 2[\s\S]*sa bague[\s\S]*Elle brille la nuit\.[\s\S]*Révélé[\s\S]*Il a perdu une bague\./i);
  await expect.poll(() => autre.locator('.pnj-colonne').first().locator('h2').allInnerTexts()).toEqual(['Notes MJ', 'Dialogues']);
  await autre.getByText('« Encore des curieux, tiens ! »').waitFor();
  await autre.locator('.pnj-replique .mot-violet', { hasText: 'curieux' }).waitFor();
  expect(await autre.locator('.pnj-replique').getByRole('checkbox').isChecked()).toBe(true);
  await autre.locator('.revele .mot-bleu', { hasText: 'brille' }).waitFor();
  expect(await autre.locator('.pnj-replique').getByRole('checkbox').isChecked()).toBe(true);
  await autre.getByText('Un homme bourru.').waitFor();
  await autre.locator('.note-lue .mot-rouge', { hasText: 'Klarg' }).waitFor();
  await autre.getByRole('button', { name: 'Factions', exact: true }).click();
  await autre.getByText('« La guilde veille. »').waitFor();
  expect(await autre.getByText('Elle cache un trésor.').count()).toBe(0);
  expect(await colonne(autre)).toContain('Ses rangs');
  await menu(autre, 'Bestiaire');
  await autre.getByText('Une bête rusée.').waitFor();
  expect(await autre.getByRole('heading', { name: 'À son tour' }).count()).toBe(0);
  expect(await autre.locator('.pnj-colonne').first().locator('h2').allInnerTexts()).toContain('Capacités spéciales');
  await menu(autre, 'Journal');
  await autre.getByText(/Nid détruit/).first().waitFor();
  await menu(autre, 'Storyboard');
  await autre.getByRole('button', { name: 'Boutique', exact: true }).click();
  await expect.poll(() => autre.locator('.boutique-marchand').innerText()).toContain('26 po');

  expect(erreurs).toEqual([]);
});

it('sépare la version de test de l’application', async () => {
  const { contexte, page } = await poste();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.getByLabel('Nom de l’aventure').fill('Vraie partie');
  await page.getByRole('button', { name: 'Créer et ouvrir' }).click();
  await page.getByRole('button', { name: 'Fermer le menu' }).waitFor();
  // Le service hors ligne de l'application est en place : il ne doit pas répondre pour test/.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  const essai = await contexte.newPage();
  await essai.goto(`${adresse}test/`);
  await expect.poll(() => essai.title()).toBe('TEST · StoryBoard DM');
  await essai.getByText('Aucun pack installé.').waitFor();
  expect(await essai.getByText('Vraie partie').count()).toBe(0);
  const bases = await essai.evaluate(async () => (await indexedDB.databases()).map((b) => b.name!));
  expect(bases.filter((b) => b.startsWith('essai-sbdm-')).length).toBeGreaterThan(0);

  // Une partie créée en test n'apparaît pas dans l'application.
  await essai.getByLabel('Fichier du pack').setInputFiles(await pack());
  await essai.getByRole('button', { name: 'Nouvelle partie' }).click();
  await essai.getByLabel('Nom de l’aventure').fill('Partie d’essai');
  await essai.getByRole('button', { name: 'Créer et ouvrir' }).click();
  await essai.getByRole('button', { name: 'Fermer le menu' }).waitFor();
  const accueil = await contexte.newPage();
  await accueil.goto(adresse);
  await accueil.getByText('Vraie partie').first().waitFor();
  expect(await accueil.getByText('Partie d’essai').count()).toBe(0);
  expect(erreurs).toEqual([]);
  await contexte.close();
});
