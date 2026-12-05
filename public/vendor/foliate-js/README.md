# foliate-js

Source: https://github.com/johnfactotum/foliate-js

Revision: 78914aef4466eb960965702401634c2cb348e9b1

License: MIT, see LICENSE. JavaScript files retain their upstream source except for the lifecycle patch in paginator.js described below.

Yisu loads EPUB documents through its own JSZip adapter and TXT documents through its text adapter. Only the view, EPUB, pagination, location, annotation, search and text modules are included. The upstream file-detection entry point and other formats are not used. Keep these files at one revision when updating.

Local patch: paginator.js ignores delayed font/style callbacks after a view is replaced or destroyed, skips rendering detached documents, disconnects the section resize observer, and makes destruction safe before the first section finishes loading. This fixes errors reproduced when changing font size and immediately leaving the reader. The Electron smoke test covers that sequence.
