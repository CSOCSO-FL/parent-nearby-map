"use strict";

const byId = (id) => document.getElementById(id);
const form = byId("unlock");
const status = byId("status");
const directory = byId("directory");
const mapElement = byId("map");
const symbols = {woman: "♀", man: "♂", person: "●"};
let people = [];
let map;
let layers;
const localPreview = window.location.protocol === "file:";
const snapshotInput = form.elements.snapshot;
const passwordInput = form.elements.password;
const passwordButton = byId("show-password");

if (localPreview) {
  byId("local-file").hidden = false;
  snapshotInput.required = true;
  status.textContent = "Choose demo-map-data.json for a test, or select your encrypted map file.";
}

function showPassword(show) {
  passwordInput.type = show ? "text" : "password";
  passwordButton.textContent = show ? "Hide password" : "Show password";
}

passwordButton.addEventListener("click", () => showPassword(passwordInput.type === "password"));

async function loadSnapshot() {
  if (localPreview) {
    const file = snapshotInput.files[0];
    if (!file) throw new Error("Choose the encrypted map JSON file first.");
    try {
      return JSON.parse(await file.text());
    } catch {
      throw new Error("That file is not a valid map JSON file.");
    }
  }
  let response;
  try {
    response = await fetch("./map-data.json", {cache: "no-store"});
  } catch {
    throw new Error("The map file could not be reached. Try again after checking your connection.");
  }
  if (response.status === 404) throw new Error("The organizer hasn’t uploaded map-data.json yet.");
  if (!response.ok) throw new Error("The map file could not be loaded. Try again shortly.");
  try {
    return await response.json();
  } catch {
    throw new Error("The hosted map file is not valid JSON.");
  }
}

function avatar(icon) {
  const span = document.createElement("span");
  span.className = "avatar";
  span.setAttribute("aria-hidden", "true");
  span.textContent = symbols[icon] || symbols.person;
  return span;
}

function contactLinks(person) {
  const links = document.createElement("div");
  links.className = "contacts";
  if (person.email) {
    const email = document.createElement("a");
    email.href = "mailto:" + encodeURIComponent(person.email).replace("%40", "@");
    email.textContent = person.email;
    links.append(email);
  }
  if (person.phone) {
    const phone = document.createElement("a");
    phone.href = "tel:" + person.phone.replace(/[^+\d]/g, "");
    phone.textContent = person.phone;
    links.append(phone);
  }
  return links;
}

function addBasemap() {
  const unavailable = "The background map couldn’t load. You can still use the directory and location circles.";
  if (typeof L.maplibreGL !== "function" || !window.maplibregl) {
    status.textContent = unavailable;
    return;
  }
  let loaded = false;
  try {
    const basemap = L.maplibreGL({
      style: "https://tiles.openfreemap.org/styles/liberty",
      attribution: '<a href="https://openfreemap.org/">OpenFreeMap</a> · '
        + '© <a href="https://www.openmaptiles.org/">OpenMapTiles</a> · '
        + 'Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const renderer = basemap.getMaplibreMap();
    renderer.on("error", () => {
      if (!loaded) status.textContent = unavailable;
    });
    renderer.once("load", () => {
      loaded = true;
      if (status.textContent === unavailable) status.textContent = "";
    });
  } catch {
    status.textContent = unavailable;
  }
}

function render(fit = false) {
  const search = byId("search").value.trim().toLowerCase();
  const matches = people.filter((person) => person.name.toLowerCase().includes(search));
  const list = byId("parents");
  list.replaceChildren();
  byId("count").textContent = String(matches.length);
  layers?.clearLayers();
  const bounds = map ? L.latLngBounds([]) : null;
  for (const person of matches) {
    const row = document.createElement("li");
    const label = document.createElement(map ? "button" : "div");
    label.append(avatar(person.icon), document.createTextNode(" " + person.name));
    row.append(label, contactLinks(person));
    list.append(row);
    if (!map) continue;
    const center = [person.lat, person.lon];
    const circle = L.circle(center, {radius: 1609.344, color: "#16715e", weight: 1.5, fillOpacity: .12})
      .addTo(layers);
    const icon = L.divIcon({className: "map-avatar", html: avatar(person.icon),
      iconSize: [32, 32], iconAnchor: [16, 16]});
    const marker = L.marker(center, {icon, title: person.name}).addTo(layers);
    const popup = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = person.name;
    popup.append(name, contactLinks(person));
    marker.bindPopup(popup);
    circle.on("click", () => marker.openPopup());
    label.addEventListener("click", () => {
      map.setView(center, 12);
      marker.openPopup();
      mapElement.scrollIntoView({block: "nearest"});
    });
    bounds.extend(circle.getBounds());
  }
  if (!matches.length) {
    const empty = document.createElement("li");
    empty.textContent = search ? "No names match your search." : "No parent locations have been added.";
    list.append(empty);
  }
  if (fit && bounds?.isValid()) map.fitBounds(bounds, {padding: [30, 30], maxZoom: 12});
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.textContent = "Opening map…";
  try {
    const snapshot = await loadSnapshot();
    if (!window.crypto?.subtle) throw new Error("Open this map in an updated browser using a local file or HTTPS.");
    if (snapshot?.version !== 1) throw new Error("Choose an encrypted map file made with Map Export.");
    try {
      people = await ParentMapCrypto.decrypt(snapshot, form.elements.password.value);
    } catch {
      throw new Error("The password didn’t unlock this map. Check it and try again.");
    }
    directory.hidden = false;
    byId("lock").hidden = false;
    form.hidden = true;
    form.reset();
    showPassword(false);
    status.textContent = snapshot.demo === true ? "Preview · Fictional parent profiles" : "";
    if (window.L) {
      map = L.map(mapElement, {maxZoom: 14}).setView([26.08, -80.2], 11);
      layers = L.layerGroup().addTo(map);
      addBasemap();
    } else {
      mapElement.classList.add("map-fallback");
      mapElement.textContent = "The basemap could not load. The directory is available.";
    }
    render(true);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
byId("search").addEventListener("input", () => render());
byId("lock").addEventListener("click", () => {
  map?.remove();
  map = null;
  layers = null;
  people = [];
  byId("parents").replaceChildren();
  byId("count").textContent = "";
  byId("search").value = "";
  mapElement.replaceChildren();
  directory.hidden = true;
  byId("lock").hidden = true;
  form.hidden = false;
  form.elements.password.focus();
});
