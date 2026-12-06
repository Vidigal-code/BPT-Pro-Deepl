# BPT-Pro-Deepl

**BPT-Pro-Deepl** is a browser extension (Chrome / Edge, Manifest V3) that translates the text you
select on any web page using the [DeepL API](https://developers.deepl.com/docs). The translation is
shown in a popup next to the content, in the language of your choice.

## Example

![GIF Example](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/example/example-1.gif?raw=true)

## Features

- **Translate on selection**: highlight text on a page and get the translation in a draggable popup.
- **Language switcher**: change the target language directly in the popup to retranslate.
- **API configuration**: set the DeepL API URL (Free or Pro) and your API key in the settings page.
- **Connection test**: validate the configured credentials, or keep a list of endpoints and test
  each one from the API Test Manager.
- **Keyboard shortcuts**: configurable `Alt + key` shortcuts to control the plugin.
- **Rate limiting**: at most 8 requests per minute are sent to the API.

## Installation

1. **Clone the repository and build the extension** (requires [Node.js](https://nodejs.org/) 22+):

   ```bash
   git clone https://github.com/Vidigal-code/BPT-Pro-Deepl.git
   cd BPT-Pro-Deepl
   npm ci
   npm run build
   ```

   The extension is generated in the `dist/` folder.

2. **Load the extension in Chrome or Edge**:

   ![Tutorial 1](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/example/tutorial-3.png?raw=true)
   - Open the extensions page (`chrome://extensions` or `edge://extensions`).
   - Enable **Developer Mode** (toggle in the top-right corner).

   ![Tutorial 2](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/example/tutorial-0.png?raw=true)
   - Click **Load Unpacked** and select the `dist/` folder.

   ![Tutorial 3](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/example/tutorial-1.png?raw=true)

3. **Configure the extension**:
   - Click the extension icon in the browser toolbar.
   - Enter the DeepL API URL and your API key. The URL must use HTTPS:
     - Free plan: `https://api-free.deepl.com/v2/translate`
     - Pro plan: `https://api.deepl.com/v2/translate`
   - Select the target language and save.
   - Get an API key by signing up at [DeepL](https://www.deepl.com/pro#developer).

   ![Settings](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/example/example-2.png?raw=true)

## Usage

1. Make sure the plugin status is **Active** (settings page or `Alt + A`).
2. Highlight text on a web page: the translation appears in a popup.
3. Use the selector in the popup to translate the same text into another language.
4. Close the popup with the **×** button, or let it close by itself after 15 seconds.

### Keyboard shortcuts

| Shortcut  | Action                                        |
| --------- | --------------------------------------------- |
| `Alt + A` | Activate the plugin                           |
| `Alt + K` | Deactivate the plugin                         |
| `Alt + G` | Toggle the plugin status                      |
| `Alt + T` | Open the API Test Manager / test the settings |

The keys can be changed in the settings page.

## Development

| Command                 | Description                                            |
| ----------------------- | ------------------------------------------------------ |
| `npm run build`         | Bundles the extension into `dist/`                     |
| `npm run dev`           | Rebuilds on every change (with source maps)            |
| `npm run typecheck`     | Type-checks the project                                |
| `npm run lint`          | Runs ESLint                                            |
| `npm run format`        | Formats the code with Prettier                         |
| `npm test`              | Runs the test suite                                    |
| `npm run test:coverage` | Runs the tests and writes the coverage report          |
| `npm run check`         | Type-check, lint, format check and tests with coverage |

### Project structure

```
assets/            Source of the extension icon (SVG)
public/            Static files copied as-is to dist/ (manifest, icons)
scripts/           Build script
src/
  background/      Service worker: rate limiting and calls to the DeepL API
  content/         Content script: selection handling and in-page UI
  popup/           Settings page shown from the toolbar icon
  shared/          Settings, message contracts and helpers used by all parts
tests/             Test suite, mirroring the src/ layout
```

The API key never leaves the extension storage and the service worker: pages and the content script
only ask the background to translate.

### Code quality analysis

The project is configured for [SonarQube](https://www.sonarsource.com/products/sonarqube/). With the
server address and a token available in the environment, run:

```bash
npm run test:coverage
SONAR_HOST_URL=<server-url> SONAR_TOKEN=<token> npm run sonar
```

## Technologies Used

- **TypeScript** with strict type checking
- **Chrome Extension APIs** (Manifest V3)
- **esbuild** for bundling
- **Vitest** and **jsdom** for testing
- **ESLint** and **Prettier** for code quality

The previous JavaScript implementation is kept in the
[`legacy/javascript`](https://github.com/Vidigal-code/BPT-Pro-Deepl/tree/legacy/javascript) branch.

## License

This project is licensed under the **MIT License**.

See the [LICENSE](https://github.com/Vidigal-code/BPT-Pro-Deepl/blob/main/License.mit) file for more
details.

## Credits

- **Creator**: Kauan Vidigal
- **Translation API**: [DeepL](https://www.deepl.com/)
- **Contributions**: Contributions are welcome! Feel free to fork the repository, open an issue, or
  submit a pull request for improvements or new features.

## Links

- [DeepL API Documentation](https://developers.deepl.com/docs)
- [Chrome Extensions Documentation](https://developer.chrome.com/docs/extensions)
