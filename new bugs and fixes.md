```
6:59:21 pm [vite] Internal server error: Failed to resolve import "pdfjs-dist/build/pdf.worker.min.mjs?url" from "src/documents/documentParser.ts". Does the file exist?
  Plugin: vite:import-analysis
  File: C:/code/projects/autofeel/local-autofill-assistant/src/documents/documentParser.ts:122:34
  82 |          // which reliably emits the asset for the WXT/Vite build (bare-specifier
  83 |          // `new URL(..., import.meta.url)` is not consistently resolved by Vite).
  84 |          const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
     |                                   ^
  85 |          pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  86 |          const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      at TransformPluginContext._formatLog (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:30416:39)
      at TransformPluginContext.error (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:30413:14)
      at normalizeUrl (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:27438:18)
      at file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:27506:30
      at async Promise.all (index 2)
      at TransformPluginContext.transform (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:27474:4)
      at EnvironmentPluginContainer.transform (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:30201:14)
      at loadAndTransform (file:///C:/code/projects/autofeel/local-autofill-assistant/node_modules/vite/dist/node/chunks/node.js:20124:26)
```

- Getting this error on uploading a pdf resume.

- Also mention that since we are using a dark theme, all the text should be contrasting with that.

- There should be some sort of intelligence of the autofill feature that can indentify what field the user is currently on, check the HTML div and are parent div to check for 'label' names. And then match to the most likely answer that is saved in the memory and then suggest anything.