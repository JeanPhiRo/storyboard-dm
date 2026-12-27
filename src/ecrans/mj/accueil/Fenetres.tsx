// Fenêtres de l'accueil : une par action qui demande un nom ou une confirmation.
import { useState } from 'react';
import { Fenetre } from '../../../composants/Fenetre';
import { useMagasin } from '../../../etat/magasin';
import type { Aventure } from '../../../modele/pack';
import type { Partie } from '../../../modele/partie';
import type { PackLu, SauvegardeLue } from '../../../services/import-export';
import { cleNom, comparerVersions, erreurNom, libelleVersion, nomLibre, nomPris } from '../../../services/accueil';

const quand = (t: number) => new Date(t).toLocaleString('fr-BE', { dateStyle: 'short', timeStyle: 'short' });

function ChampNom({ nom, setNom, erreur }: { nom: string; setNom: (v: string) => void; erreur: string | null }) {
  return (
    <label>
      <span className="lab">Nom de l’aventure</span>
      <input className="champ" autoFocus maxLength={80} value={nom} onChange={(e) => setNom(e.target.value)} aria-invalid={!!erreur} />
      {/* Champ encore vide : le bouton grisé suffit, pas de reproche avant la saisie. */}
      {erreur && cleNom(nom) && <span className="petit alerte" role="alert">{erreur}</span>}
    </label>
  );
}

export function FenetreNouvellePartie({ aventure, fermer }: { aventure: Aventure; fermer: () => void }) {
  const { parties, nouvellePartie } = useMagasin();
  const [nom, setNom] = useState('');
  const erreur = erreurNom(parties, nom);
  return (
    <Fenetre titre="Nouvelle partie" action="Créer et ouvrir" bloquee={!!erreur} fermer={fermer}
      valider={() => { fermer(); void nouvellePartie(aventure.id, nom); }}>
      <p className="doux">{aventure.titre}, {libelleVersion(aventure)}</p>
      <ChampNom nom={nom} setNom={setNom} erreur={erreur} />
    </Fenetre>
  );
}

export function FenetreMajPack({ installe, lu, fermer }: { installe: Aventure; lu: PackLu; fermer: () => void }) {
  const { parties, installerPack } = useMagasin();
  const nouveau = lu.aventure;
  const ordre = comparerVersions(nouveau.version, installe.version);
  const n = parties.filter((p) => p.packId === installe.id).length;
  const [titre, action] = ordre > 0 ? ['Mettre à jour ce pack ?', 'Mettre à jour'] : ordre < 0 ? ['Revenir à une version plus ancienne ?', 'Remplacer'] : ['Réinstaller ce pack ?', 'Réinstaller'];
  return (
    <Fenetre titre={titre} action={action} danger={ordre < 0} fermer={fermer} valider={() => { fermer(); void installerPack(lu); }}>
      <p>{installe.titre} est déjà installé.</p>
      <div className="grille2">
        <div className="tuile"><div className="lab">Installée</div><div className="n fenetre-version">{installe.version ?? 'Sans version'}</div></div>
        <div className="tuile"><div className="lab">Dans le fichier</div><div className="n fenetre-version nouvelle">{nouveau.version ?? 'Sans version'}</div></div>
      </div>
      {n > 0 && <p className="doux">{n > 1 ? `Tes ${n} parties utiliseront` : 'Ta partie utilisera'} le pack du fichier. L’avancement et tes textes modifiés sont conservés.</p>}
    </Fenetre>
  );
}

export function FenetreSupprimerPack({ aventure, fermer }: { aventure: Aventure; fermer: () => void }) {
  const { parties, supprimerPack } = useMagasin();
  const liees = parties.filter((p) => p.packId === aventure.id);
  const s = liees.length > 1;
  return (
    <Fenetre titre="Supprimer ce pack ?" action="Supprimer le pack" danger fermer={fermer} valider={() => { fermer(); void supprimerPack(aventure.id); }}>
      {liees.length === 0 ? <p>{aventure.titre}, {libelleVersion(aventure)}, n’est utilisé par aucune partie.</p> : (
        <>
          <p>{aventure.titre}, {libelleVersion(aventure)}, est utilisé par {liees.length} partie{s ? 's' : ''} :</p>
          <ul>{liees.map((p) => <li key={p.id}>{p.nom}</li>)}</ul>
          <p className="doux">{s ? 'Elles sont conservées, mais tu ne pourras plus les ouvrir' : 'Elle est conservée, mais tu ne pourras plus l’ouvrir'} tant que le pack n’est pas réinstallé.</p>
        </>
      )}
    </Fenetre>
  );
}

export function FenetreSupprimerPartie({ partie, fermer }: { partie: Partie; fermer: () => void }) {
  const supprimerPartie = useMagasin((s) => s.supprimerPartie);
  return (
    <Fenetre titre="Supprimer cette partie ?" action="Supprimer la partie" danger fermer={fermer} valider={() => { fermer(); void supprimerPartie(partie.id); }}>
      <p>« {partie.nom} » sera définitivement supprimée de ce navigateur, avec son journal et ses personnages.</p>
      <p className="doux">Exporte-la d’abord si tu veux en garder une copie.</p>
    </Fenetre>
  );
}

/** Demande confirmation avant d'écraser une partie, et un autre nom si celui de la sauvegarde est déjà pris. */
export function FenetreRestaurer({ sauvegarde: s, fermer }: { sauvegarde: SauvegardeLue; fermer: () => void }) {
  const { parties, restaurer } = useMagasin();
  const existante = parties.find((p) => p.id === s.partie.id);
  const [aRenommer] = useState(() => !!erreurNom(parties, s.partie.nom, s.partie.id));
  const [nom, setNom] = useState(() => (nomPris(parties, s.partie.nom, s.partie.id) ? nomLibre(parties, s.partie.nom, s.partie.id) : s.partie.nom));
  const erreur = erreurNom(parties, nom, s.partie.id);
  return (
    <Fenetre titre={existante ? 'Remplacer la partie existante ?' : 'Ce nom est déjà utilisé'} action={existante ? 'Remplacer' : 'Restaurer'}
      danger={!!existante} bloquee={!!erreur} fermer={fermer} valider={() => { fermer(); void restaurer(s, nom); }}>
      {existante && (
        <>
          <p>« {existante.nom} » existe déjà ici.</p>
          <div className="grille2">
            <div className="tuile"><div className="lab">Ici</div>Modifiée le {quand(existante.modifieLe)}</div>
            <div className="tuile"><div className="lab">Sauvegarde</div>Exportée le {quand(s.exporteLe)}</div>
          </div>
          {existante.modifieLe > s.partie.modifieLe && <p className="alerte">La sauvegarde est plus ancienne : ce que tu as joué depuis sera perdu.</p>}
        </>
      )}
      {aRenommer && <><p>Une autre aventure s’appelle déjà « {s.partie.nom} ». Donne un nom différent à celle que tu restaures.</p><ChampNom nom={nom} setNom={setNom} erreur={erreur} /></>}
      {s.textes && Object.keys(s.textes).length > 0 && <p className="doux">Elle remet aussi tes textes modifiés du pack, pour toutes ses parties.</p>}
    </Fenetre>
  );
}
