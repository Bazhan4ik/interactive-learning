# video engine

Generated videos: an LLM writes short videos as code (shapes, text,
characters, transitions), and the engine animates them in the browser. Each
scene is a video with text next to it.

```sh
nvm use        # Node >= 22.17
npm install
npm run dev    # then open http://localhost:5173
npm test
```

- Engine architecture: [`src/lib/engine/README.md`](src/lib/engine/README.md)
- Adding library objects: [`src/lib/library/README.md`](src/lib/library/README.md)
- Making scenes and writing videos: [`src/scenes/README.md`](src/scenes/README.md)
