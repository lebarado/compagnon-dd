# Compagnon D&D

PWA de fiche de personnage et de carnet de campagne pour Donjons & Dragons (règles 2024), utilisée sur téléphone à la table. Tout est en français. Usage strictement personnel : l'utilisateur ne diffuse pas l'app.

## Périmètre

- Création de n'importe quel personnage (12 classes et leurs sous-classes, 10 espèces, 16 historiques, dons), niveaux 1 à 20.
- Tout est modifiable : sur Perso, toucher une case (CA, initiative, vitesse, taille, perception passive, bonus de maîtrise, caractéristique, sauvegarde, compétence, maximum de ressource, mains nues, formations, résistances, vision) fixe une valeur à la main (`Personnage.fiche`, marquée ✎) ou la rend au calcul. Attaques et aptitudes libres : `attaquesLibres`, `aptitudesLibres`.
- Création par défaut = une fiche à remplir (`src/composants/FormulaireFiche.tsx`, aussi pour « Modifier la fiche ») : l'utilisateur recopie sa fiche papier. Les valeurs recopiées (`Personnage.fiche` : caracs finales, PV max, compétences, expertises) font foi sur les calculs ; les choix de carac/compétence correspondants ne sont plus demandés. La création guidée pas à pas reste accessible.
- Écrans : Perso, Combat, Sorts (lanceurs), Sac, Carnet, Règles (encyclopédie : règles, états, sorts, dons, équipement…). Plusieurs personnages.
- Les combats et les dés se jouent en vrai : pas de lanceur de dés. Combat est une fiche statique (pas de suivi de tour ni de round) : PV, CA, ressources, ennemis, et ce que je peux faire (action, action Bonus, réaction…) ; toucher une option ouvre sa règle et permet de dépenser son coût.
- Carnet : une note par session (`Personnage.sessionEnCours`). Pendant la partie, saisie rapide en journal typé (`Note.entrees` : fait, PNJ, lieu, quête, indice, butin ; ★ important). Un PNJ, lieu ou quête est relié à sa fiche, retrouvée par nom ou créée (action `entree`) ; la fiche liste ce que le journal en dit (`apparitions`). Les quêtes ont un statut, les PNJ une attitude. « Terminer » demande où on s'est arrêté et quoi faire ensuite (`arret`, `aFaire`), repris dans « Précédemment » avec les lignes ★. Les ennemis ajoutés en combat s'y inscrivent (`Note.rencontres`, regroupés par nom), et leurs notes y sont reportées à la fin du combat.
- Personnage de l'utilisateur : Nain Moine Fermier, Credo de la Paume (test de référence `src/test/pack.ts`).

## Le contenu du manuel est privé

- Le dépôt GitHub est public : il ne contient **aucun** contenu du manuel. `reference/`, `manuel/`, `data/` et `public/pack-manuel.json` sont dans `.gitignore`.
- Les règles sont un « pack » JSON construit localement (`python tools/construire_pack.py` → `public/pack-manuel.json`, validé au passage). L'app le charge au premier lancement : servi par le serveur local, ou importé comme fichier sur le téléphone (écran d'import), puis gardé en IndexedDB.
- Le manuel n'est jamais recopié : `resume` (une ligne utile en partie) et `detail` (liste courte) sont reformulés. Chaque entrée porte `page` = page imprimée.
- Ne jamais inventer une règle. Les versions en ligne (SRD) ne servent pas de source : seul le manuel 2024 fait foi. Signaler toute ambiguïté à l'utilisateur (`meta.aVerifier`).

## Sources du pack (`manuel/`, privé)

- `manuel/sources/*.py` : générateurs (une classe par fichier, `commun.py` pour les aides). Lancer depuis `manuel/sources` (`python classe_guerrier.py`) puis `python tools/construire_pack.py` depuis la racine.
- `moine.json` vient d'une conversion ; ses sous-classes autres que la Paume sont ajoutées par `moine_sous_classes.py`.
- Tables d'emplacements (`manuel/emplacements.json`) écrites par Barde (complet), Guerrier (tiers), Paladin (demi), Occultiste (pacte).
- Sorts : `tools/extraire_sorts.py` découpe l'OCR en `reference/sorts-brut.json` ; les résumés sont rédigés dans `manuel/sources/sorts_*.py`. Identifiant de sort = `slug` du nom (minuscules, sans accents, œ→oe, autres caractères → `-`), identique dans `src/regles/noms.ts` et `commun.py`.
- Classement des sorts (de l'app, pas du manuel) : `manuel/sources/sorts_styles.py` (1 ou 2 styles par sort, ids dans `STYLES_SORT` de `noms.ts`) et `sorts_degats.py` (moyenne au niveau de base, types, zone ; `CORRECTIONS` pour les cas mal lus). Écrans Sorts et Règles : rangement par niveau, style, élément ou puissance (`src/composants/StylesSorts.tsx`).
- Formules (`src/regles/formule.ts`) : `niveau`, `bm`, `mod.X`, `carac.X`, `table.COL`, `dd`, `dd.sort`, `attaque.sort`, `de.mainsNues`, `max`, `min`, division entière. Modèles de texte : `{expr}` et `{+expr}` (signé).
- `optionsCombat[].emplacement` : `action`, `bonus`, `reaction`, `touche`, `debut-de-tour`, `fin-de-tour`, `initiative`, `declencheur`.
- Vocabulaire de l'édition française : Pointe (Dash), Soutien (Help), Furtivité (Hide), Intention (Ready), Agrippé (Grappled), Neutralisé (Incapacitated), Credo (Focus), Conduit divin, Second souffle, Fougue.

## Accès au manuel

Le PDF (`reference/manuel-des-joueurs-2024.pdf`, scan) ne doit jamais être lu en entier. **Page PDF = page imprimée + 1.**

- OCR Tesseract (fra, `reference/tessdata`) : `reference/ocr/p<N>.txt` (pleine page, N = page PDF, assemblé dans `reference/manuel-ocr.txt`) et `reference/ocr-col/p<N>g.txt` / `p<N>d.txt` (colonne par colonne, plus fiable ; `python -I tools/ocr_colonnes.py <début> <fin>`).
- Quand l'OCR est douteux, lire l'image : `python -I tools/rendre_pages.py reference/manuel-des-joueurs-2024.pdf <dossier> 55 <page PDF>[:zone]…`, zones `a`/`b` (moitiés haute/basse), `g`/`d` (colonnes), `hg`, `hd`, `bg`, `bd`.
- Pages imprimées : création 38-42, classes 50-175 (Moine 126-133), historiques 178-185, espèces 186-197, dons 198-211, équipement 212-235, sorts 236-343, glossaire 360-377.

## Commandes

- `npm run dev` (aussi dans `.claude/launch.json`), `npm test`, `npm run build`, `npm run regles` (= construire le pack).
- Les scripts appellent `node node_modules/...` directement : le `&` du dossier `D&D` casse les raccourcis `.cmd` de npm sous Windows.
- En ligne : https://lebarado.github.io/compagnon-dd/ (dépôt `lebarado/compagnon-dd`). Un push sur `main` teste, compile et redéploie (`.github/workflows/pages.yml`) ; les tests qui lisent le pack sont sautés en CI. Les commits utilisent l'adresse noreply GitHub.

## Code

- `src/regles/types.ts` (schéma du pack), `pack.ts` (chargement, IndexedDB), `calculs.ts` (fonctions pures : caracs, CA, pv, ressources, sorts…), `options.ts` (options de combat), `formule.ts`, `equipement.ts`, `noms.ts`.
- `src/etat/personnage.ts` (état v2, réducteur), `combat.ts` (tour en cours), `stockage.ts` (localStorage, export/import).
- `src/ecrans/` : un fichier par écran ; `src/composants/Feuille.tsx` : panneau du bas.
- Montée de niveau en revue (`FeuilleNiveau` dans `Perso.tsx`) : rien ne change avant « Valider ». Sous-classe, puis chaque nouveauté (`nouveautesNiveau` dans `src/regles/niveau.ts` : aptitudes, BM, PV, CA, vitesse, mains nues, ressources, emplacements, sorts, choix), puis les PV. Une fois validées, elles restent dans `Personnage.nouveautes` : pastilles rouges (`src/composants/Nouveautes.tsx`) sur l'onglet et l'élément concerné, retirées quand on le touche (action `vu`) ou par « Tout vu ».
- Fiche recopiée : `Fiche.niveau` date la recopie (posé à la création, ou à la première montée de niveau pour les anciennes fiches). Ce qui est gagné après (amélioration de caractéristique, compétences, expertises) se demande et s'ajoute aux valeurs reportées (`apresFiche` dans `calculs.ts`).
- Annuler : les gestes de partie (PV, ressources, options de combat, repos, niveau, suppressions…) affichent un bandeau « Annuler » 5 s au-dessus des onglets (`src/etat/annulable.ts`, `src/composants/Annulation.tsx`, branché dans `App.tsx`). Les appuis répétés (−1 PV…) se cumulent. Pas de confirmation quand l'annulation suffit (Fin du combat).
- Panneaux (`Feuille`) : en-tête collant, poignée à glisser vers le bas, le geste Retour du téléphone ferme le panneau du dessus (une entrée d'historique tant qu'un panneau est ouvert).
- Tablette (≥ 760 px, `styles-theme.css`) : Perso, Combat et Carnet passent en deux colonnes via `main.en-colonnes` et les zones `zone-haut` / `zone-cote` / `zone-bas` (en `display: contents` sur téléphone, donc rien ne change) ; groupes de sorts et sac en deux colonnes (`grille-groupes`), Règles en quatre rubriques par ligne.
- Clavier du téléphone : `interactive-widget=resizes-content` (index.html) et `--clavier` (visualViewport, `main.tsx`) remontent les panneaux ; Entrée dans un champ d'un panneau appuie sur son unique bouton principal.
- L'onglet courant est gardé (localStorage `onglet`) ; toucher un champ de nombre sélectionne sa valeur (`main.tsx`).
- Tests : `src/regles/*.test.ts`, `src/etat/*.test.ts`. Aucune régression à la montée de niveau.

## Contraintes de design (non négociables)

- Un écran = une intention. 5 à 7 éléments visibles au plus ; le reste se déplie.
- En combat : seulement ce qui est faisable maintenant. Un titre, le coût, le dé. L'explication est à un appui et se referme facilement.
- Boutons d'au moins 48 px, usage à une main.
- Identité propre, qui ne rappelle pas la mise en page du manuel (ni papier crème, ni cadres doubles, coins biseautés, ovales ou cases imitant l'imprimé, ni capitales espacées) : « carnet d'aventurier » moderne. Une couleur d'accent (cuivre), une pour « disponible » (vert), une pour « épuisé » (gris), contraste AA. Mode sombre par défaut, mode clair au choix. Toutes les couleurs, rayons, ombres et polices sont des variables dans `src/styles-theme.css` (`:root` sombre, `:root[data-theme='clair']`). Polices auto-hébergées (`@fontsource-variable`) : Manrope (texte et chiffres tabulaires), Bricolage Grotesque (titres). Cartes à coins arrondis simples, bordure fine ou ombre douce. Écran Perso en tableau de bord qui garde la logique de la feuille : cartouche, caractéristiques en deux colonnes avec JS et compétences, encadrés Aspect / Passé et personnalité (`src/composants/Recit.tsx`, importable par un lien `#recit=`). Icônes game-icons.net (CC BY 3.0) extraites par `node tools/icones.mjs` dans `src/composants/icones-data.ts`, en `currentColor`, emblème de classe comme portrait. Icône d'app : `public/icone.svg` (d20 souriant), PNG régénérés par `python tools/generer_icones.py` (Chrome sans fenêtre).
- Paramètres d'affichage (`src/etat/parametres.ts`, localStorage, choisis sur l'écran Personnages) : interface « Carnet » (défaut, `styles-theme.css`) ou « Épure » (`src/styles-epure.css`, tout sous `[data-style='epure']` : fond #0a0a0a / #fafafa, bordures 1 px légères sans ombres, un accent orange vif, titres serrés, chiffres et badges en JetBrains Mono, couleurs par sens : PV, CA, initiative, vitesse, taille, perception et chaque caractéristique (`data-carac`), grilles en mosaïque, survols) ; thème « Sombre » (défaut) ou « Clair » (`data-theme` sur `<html>`, posé avant le rendu par `index.html`, couleur de barre ajustée) ; fiche « Feuille 2024 » par défaut, ou « Ancienne feuille » (disposition 2014 : caractéristiques en colonne, bloc Jets de sauvegarde, bloc Compétences alphabétique). Seule la disposition de Perso change : l'ancienne feuille garde exactement la même identité graphique.
- PV : composant partagé `src/composants/PointsDeVie.tsx` (Perso et Combat), avec la Concentration en cours et le rappel du JS Con après des dégâts.

## Groupe et session

- Carnet → Groupe : coéquipiers (saisis à la main ou reçus en session) et mes notes sur eux (jamais envoyées).
- Session en direct : `src/etat/session.ts` (PeerJS, relais public pour la mise en relation, puis WebRTC direct ; l'hôte relaie les cartes), `useSession.ts` (reprise auto après veille). Code de 4 caractères.
- Seule la `CartePublique` circule : nom, espèce, classe, niveau, santé approximative (indemne / blessé / gravement blessé / 0 PV), états, Concentration. Jamais PV, CA ni fiche.
- PV, CA et la ressource principale sont les plus gros chiffres de l'écran.
- PV, ressources, objets : un ou deux appuis, sans formulaire.
- En cas d'hésitation entre une fonctionnalité et un écran léger : écran léger, fonctionnalité proposée en option.
