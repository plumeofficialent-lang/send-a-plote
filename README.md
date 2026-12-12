# Send a Plote

Messagerie confidentielle pour Windows. Les plotes (messages) ne sont lisibles que par l'expéditeur et le destinataire, et s'autodétruisent après 14 jours. Pas de pub, pas de traceur.

## Télécharger

Prends le dernier `SendAPlote-Installation-x.y.z.exe` dans les [Releases](../../releases/latest). L'appli se met ensuite à jour toute seule.

## Développement

```
npm install
npm start          # lancer l'appli
npm run dist       # fabriquer l'installateur dans dist/
npm run release    # fabriquer et publier une nouvelle version sur GitHub
```

Pour publier une mise à jour : augmenter `version` dans `package.json`, puis `npm run release` (avec `GH_TOKEN` défini).
