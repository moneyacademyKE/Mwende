// src/index.jsx
import { render } from "solid-js/web";
import App from "./App.jsx";
import "./index.css";

const root = document.getElementById("root");

if (import.meta.env.DEV && !(root instanceof HTMLElement)) {
  throw new Error(
    "Root element not found. Please make sure there is a <div id=\"root\"> in your index.html"
  );
}

render(() => <App />, root);
