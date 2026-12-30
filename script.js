const CONFIG = {
    apiUrl: "https://pinguana.fandom.com/api.php",
    apiPage: "Kutatási_adatbázis/API",
    fallbackImage: "assets/404_ERROR.png"
};

let database = null;
let selectedResearchId = null;
let selectedFailedVariantId = null;
let selectedTreeId = null;
let highlightedPath = [];

let allLaboratories = [];
let selectedLaboratories = new Set();

// A 25%-os érték jelenti a jelenlegi, eredeti faméretet.
let treeZoomPercent = 25;
const MIN_TREE_ZOOM = 25;
const MAX_TREE_ZOOM = 200;
const TREE_ZOOM_STEP = 5;

const elements = {
    treeSelect: document.getElementById("treeSelect"),
    treeTitle: document.getElementById("treeTitle"),
    treeDescription: document.getElementById("treeDescription"),
    status: document.getElementById("status"),
    treeViewport: document.getElementById("treeViewport"),
    treeCanvas: document.getElementById("treeCanvas"),
    nodes: document.getElementById("nodes"),
    connections: document.getElementById("connections"),
    emptyDetails: document.getElementById("emptyDetails"),
    researchDetails: document.getElementById("researchDetails"),
    reloadButton: document.getElementById("reloadButton"),
    lastUpdated: document.getElementById("lastUpdated"),
    laboratoryFilter: document.getElementById("laboratoryFilter"),
    laboratoryList: document.getElementById("laboratoryList"),
    selectAllLaboratories: document.getElementById("selectAllLaboratories"),
    clearAllLaboratories: document.getElementById("clearAllLaboratories")
};

// Alapvető segédfüggvények

function isZero(value) {
    return (
        typeof value === "string" &&
        value.trim().toUpperCase() === "ZERO"
    );
}

function isMissing(value) {
    return (
        value === undefined ||
        value === null ||
        value === "" ||
        (typeof value === "string" && value.trim() === "")
    );
}

function missing(value) {
    return isMissing(value) ? "Adat hiányos" : value;
}

function getCategory(name) {
    return (database.categories || []).find(category =>
        category.name === name
    ) || {
        name: name || "Hadászati fejlesztés",
        color: "#dc4545",
        textColor: "#ffffff"
    };
}

function getEnvironment(id) {
    return (database.environments || []).find(environment =>
        environment.id === id
    ) || null;
}

function normalizeEnvironments(value) {
    if (isZero(value) || isMissing(value)) {
        return [];
    }

    const values = Array.isArray(value) ? value : [value];

    return values.filter(item =>
        typeof item === "string" &&
        item.trim() !== "" &&
        !isZero(item)
    ).map(item => item.trim());
}

function getResearchEnvironments(research) {
    return normalizeEnvironments(research.environments)
        .map(id => getEnvironment(id))
        .filter(Boolean);
}

// Környezeti keretek kirajzolása.
// Környezet nélkül nem állítunk be keretszínt.

function renderEnvironmentFrames(wrapper, research) {
    const environments = getResearchEnvironments(research);

    const hasEnvironment = environments.length > 0;

    const highlightColor = hasEnvironment
        ? (environments[0].color || "#ffffff")
        : "transparent";

    wrapper.style.setProperty(
        "--environment-highlight-color",
        highlightColor
    );

    environments.forEach((environment, index) => {
        const frame = document.createElement("span");

        frame.className = "environment-frame";
        frame.setAttribute("aria-hidden", "true");

        frame.style.borderColor =
            environment.color || "#ffffff";

        frame.style.inset = (-5 - index * 5) + "px";

        wrapper.appendChild(frame);
    });

    return hasEnvironment;
}

function getResearch(id) {
    return database.researches.find(item =>
        item.id === id
    );
}

function getCurrentTree() {
    return database.trees.find(tree =>
        tree.id === selectedTreeId
    );
}

function setGroup(groupId, visible) {
    const group = document.getElementById(groupId);

    if (group) {
        group.hidden = !visible;
    }
}

function formatValue(value) {
    if (Array.isArray(value)) {
        return value.join(", ");
    }

    return value;
}

// Kategóriaszín sötétítése

function darkenColor(color, factor = 0.72) {
    if (
        typeof color !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(color)
    ) {
        return "#25202e";
    }

    const number = parseInt(color.slice(1), 16);

    const red = Math.round(((number >> 16) & 255) * factor);
    const green = Math.round(((number >> 8) & 255) * factor);
    const blue = Math.round((number & 255) * factor);

    return (
        "#" +
        [red, green, blue]
            .map(value => value.toString(16).padStart(2, "0"))
            .join("")
    );
}

function setTextField(elementId, groupId, value) {
    const element = document.getElementById(elementId);

    if (!element) {
        return;
    }

    if (isZero(value)) {
        element.textContent = "";
        setGroup(groupId, false);
        return;
    }

    element.textContent = missing(formatValue(value));
    setGroup(groupId, true);
}

// Laboradatok kezelése

function normalizeLaboratories(value) {
    if (isZero(value) || isMissing(value)) {
        return [];
    }

    const values = Array.isArray(value) ? value : [value];

    return values
        .filter(item =>
            typeof item === "string" &&
            item.trim() !== "" &&
            !isZero(item)
        )
        .map(item => item.trim());
}

// A laborokat csak az aktuális kutatási fából gyűjtjük ki.

function collectLaboratories() {
    const tree = getCurrentTree();
    const laboratories = new Set();

    if (!tree) {
        allLaboratories = [];
        selectedLaboratories.clear();
        return;
    }

    (tree.researches || []).forEach(entry => {
        const research = getResearch(entry.researchId);

        if (!research) {
            return;
        }

        normalizeLaboratories(
            research.idealLaboratory
        ).forEach(laboratory => {
            laboratories.add(laboratory);
        });

        normalizeLaboratories(
            research.usableLaboratory
        ).forEach(laboratory => {
            laboratories.add(laboratory);
        });
    });

    allLaboratories = [...laboratories].sort(
        (a, b) => a.localeCompare(b, "hu")
    );

    selectedLaboratories = new Set(allLaboratories);
}

// Laboratóriumlista kirajzolása

function renderLaboratoryFilter() {
    elements.laboratoryList.innerHTML = "";

    if (allLaboratories.length === 0) {
        elements.laboratoryFilter.hidden = true;
        return;
    }

    elements.laboratoryFilter.hidden = false;

    allLaboratories.forEach((laboratory, index) => {
        const label = document.createElement("label");
        label.className = "laboratory-option";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = selectedLaboratories.has(laboratory);
        checkbox.value = laboratory;
        checkbox.id = "laboratory-checkbox-" + index;

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                selectedLaboratories.add(laboratory);
            } else {
                selectedLaboratories.delete(laboratory);
            }

            applyLaboratoryFilter();
        });

        const text = document.createElement("span");
        text.textContent = laboratory;

        label.appendChild(checkbox);
        label.appendChild(text);

        elements.laboratoryList.appendChild(label);
    });
