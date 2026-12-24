import { render } from 'preact';
import { App } from './App.tsx';
import './styles/base.css';
import './styles/galley.css';
import './styles/phone.css';

render(<App />, document.getElementById('app') as HTMLElement);
