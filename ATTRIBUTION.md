# Ressources visuelles — crédits et licences

## Créations originales

Les bannières (`assets/banner-dark.svg`, `assets/banner-light.svg`), le séparateur
(`assets/divider.svg`), la signature (`assets/signature.svg`), le monogramme
(`assets/monogram.svg`), les options d'avatar (`avatar-options/*.svg`), les icônes
(`assets/icons/`), les badges (`assets/badges/`), les cartes de statistiques
(`assets/stats/`) et le motif de sphère neuronale ont été créés spécifiquement pour
le profil GitHub d'Asma Mouhli. Le motif de sphère est décoratif : il ne représente
pas une architecture technique mise en œuvre.

Les pictogrammes `assets/logos/sql.svg` et `assets/logos/seaborn.svg` sont des
créations graphiques originales (illustration de base de données / de visualisation
de données), et non les logos officiels de ces technologies.

Les illustrations des projets (`assets/projects/*.jpg`) sont les visuels du portfolio
d'Asma Mouhli, redimensionnés et compressés pour le README.

## Logos technologiques (Devicon)

Les logos de technologies proviennent de [Devicon, version 2.17.0](https://github.com/devicons/devicon/tree/v2.17.0),
via jsDelivr et les ressources du portfolio. Les fichiers sont utilisés sans recoloration,
à une exception près :

- `assets/logos/unrealengine.svg` : teinte claire (`#E8EEF9`) remplacée par un gris-bleu
  intermédiaire (`#93A0BC`) pour rester lisible sur fond clair et sur fond sombre.

Matplotlib (`assets/logos/matplotlib.svg`) a été ajouté depuis Devicon v2.17.0.

Chemin source : `https://cdn.jsdelivr.net/gh/devicons/devicon@v2.17.0/icons/{technologie}/{technologie}-original.svg`.

Voir la licence dans `assets/DEVICON-LICENSE` et les
[informations du projet Devicon](https://github.com/devicons/devicon).
Les marques restent la propriété de leurs détenteurs respectifs ; leur présence n'implique
aucune affiliation ni certification, et sert uniquement à identifier des technologies
mentionnées dans le profil.

## Données et services externes

- Statistiques : données publiques du profil GitHub, lues par `scripts/update-stats.mjs`
  (API GraphQL de GitHub avec jeton, ou API publique de contributions en repli).
  Aucun service externe n'est chargé à l'affichage du README.
- Aperçu : `preview.html` est généré avec l'API Markdown de GitHub (GFM).
