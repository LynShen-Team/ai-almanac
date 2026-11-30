// Build-time entry: renders the full page, table included, to static HTML.
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export function render(props) {
  return renderToString(<App {...props} />);
}
