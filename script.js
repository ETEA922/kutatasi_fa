
const CONFIG = {
    apiUrl: "https://pinguana.fandom.com/api.php",
    apiPage: "Kutatási_adatbázis/API",
    fallbackImage: "assets/404_ERROR.png"
};

let database = null;
let selectedResearchId = null;
let selectedTreeId = null;
let highlightedPath = [];

let allLaboratories = [];
let selectedLaboratories = new Set();

let openFailedVariantsId = null;
let selectedFailedVariantId = null;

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

// Sikertelen variánsok

function getFailedVariants(research) {
    if (!research || !Array.isArray(research.failedVariants)) {
        return [];
    }

    return research.failedVariants.filter(variant => {
        return (
            variant &&
            typeof variant === "object" &&
            !isZero(variant.name) &&
            !isMissing(variant.name)
        );
    });
}

// Kategóriaszín sötétítése

function darkenColor(color, amount = 0.38) {
    if (typeof color !== "string") {
        return "#252b38";
    }

    let hex = color.trim().replace("#", "");

    if (hex.length === 3) {
        hex = hex.split("").map(char => char + char).join("");
    }

    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
        return "#252b38";
    }

    const number = parseInt(hex, 16);

    const red = (number >> 16) & 255;
    const green = (number >> 8) & 255;
    const blue = number & 255;

    const factor = 1 - amount;

    const darkRed = Math.round(red * factor);
    const darkGreen = Math.round(green * factor);
    const darkBlue = Math.round(blue * factor);

    return (
        "#" +
        [darkRed, darkGreen, darkBlue]
            .map(value => value.toString(16).padStart(2, "0"))
            .join("")
    );
}

// Variánsmenü bezárása

function closeFailedVariantsMenu() {
    openFailedVariantsId = null;
    selectedFailedVariantId = null;

    elements.nodes
        .querySelectorAll(".failed-variants-menu")
        .forEach(menu => menu.remove());
}

// A változott mezők emberi nevei

const failedVariantFieldNames = {
    researchTime: "Kutatási idő",
    condition: "Kutatási feltétel",
    cost: "Költség",
    materials: "Alapanyagok",
    idealLaboratory: "Ideális laboratórium",
    usableLaboratory: "Használható laboratórium",
    category: "Kategória",
    image: "Kép",
    description: "Leírás"
};

// Egy változott adat megjelenítése

function appendFailedVariantChange(container, field, value) {
    if (isZero(value) || isMissing(value)) {
        return;
    }

    const item = document.createElement("div");
    item.className = "failed-variant-change";

    const label = document.createElement("div");
    label.className = "failed-variant-change-label";

    label.textContent =
        failedVariantFieldNames[field] || field;

    const content = document.createElement("div");
    content.className = "failed-variant-change-value";

    if (Array.isArray(value)) {
        const list = document.createElement("ul");

        value.forEach(entry => {
            if (isZero(entry) || isMissing(entry)) {
                return;
            }

            const li = document.createElement("li");
            li.textContent = String(entry);
            list.appendChild(li);
        });

        if (list.children.length === 0) {
            return;
        }

        content.appendChild(list);
    } else {
        content.textContent = String(value);
    }

    item.appendChild(label);
    item.appendChild(content);

    container.appendChild(item);
}

// Variáns saját leírópanelének megjelenítése

function renderFailedVariantDetails(
    research,
    variant,
    menu,
    category
) {
    menu.innerHTML = "";

    const detail = document.createElement("div");
    detail.className = "failed-variant-detail";

    const heading = document.createElement("div");
    heading.className = "failed-variant-detail-heading";
    heading.textContent = missing(variant.name);

    detail.appendChild(heading);

    const changes = variant.changes;

    if (
        !changes ||
        typeof changes !== "object" ||
        Array.isArray(changes)
    ) {
        const empty = document.createElement("p");
        empty.className = "failed-variant-empty";
        empty.textContent = "Ehhez a variánshoz még nincs megadva eltérés.";
        detail.appendChild(empty);
    } else {
        const changeContainer = document.createElement("div");
        changeContainer.className = "failed-variant-changes";

        Object.entries(changes).forEach(([field, value]) => {
            appendFailedVariantChange(
                changeContainer,
                field,
                value
            );
        });

        if (changeContainer.children.length === 0) {
            const empty = document.createElement("p");
            empty.className = "failed-variant-empty";
            empty.textContent = "Ehhez a variánshoz még nincs megadva eltérés.";
            detail.appendChild(empty);
        } else {
            detail.appendChild(changeContainer);
        }
    }

    const backButton = document.createElement("button");
    backButton.type = "button";
    backButton.className = "failed-variant-back";
    backButton.textContent = "Vissza a variánsokhoz";

    backButton.addEventListener("click", event => {
        event.stopPropagation();

        renderFailedVariantsList(
            research,
            menu,
            category
        );
    });

    detail.appendChild(backButton);
    menu.appendChild(detail);
}

// Csak a variánsnevek listája

function renderFailedVariantsList(
    research,
    menu,
    category
) {
    menu.innerHTML = "";

    selectedFailedVariantId = null;

    const variants = getFailedVariants(research);

    variants.forEach(variant => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "failed-variant-name-button";
        button.textContent = variant.name;

        button.addEventListener("click", event => {
            event.stopPropagation();

            selectedFailedVariantId = variant.id;

            renderFailedVariantDetails(
                research,
                variant,
                menu,
                category
            );
        });

        menu.appendChild(button);
    });
}

// A lenyíló menü megjelenítése

function renderFailedVariants(research, position, node) {
    closeFailedVariantsMenu();

    const variants = getFailedVariants(research);

    if (variants.length === 0) {
        return;
    }

    const category = getCategory(research.category);
    const darkBackground = darkenColor(category.color, 0.38);

    openFailedVariantsId = research.id;

    const menu = document.createElement("div");

    menu.className = "failed-variants-menu";
    menu.dataset.researchId = research.id;

    menu.style.position = "absolute";
    menu.style.left = position.x + "px";
    menu.style.top = (
        position.y + node.offsetHeight + 12
    ) + "px";

    menu.style.backgroundColor = darkBackground;
    menu.style.borderColor = category.color;
    menu.style.zIndex = "20";

    menu.addEventListener("click", event => {
        event.stopPropagation();
    });

    renderFailedVariantsList(
        research,
        menu,
        category
    );

    elements.nodes.appendChild(menu);
}

// Laboradatok kezelése

function normalizeLaboratories(value) {
    if (
        isZero(value) ||
        isMissing(value)
    ) {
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

// Laborok összegyűjtése az aktuális kutatási fából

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

    applyLaboratoryFilter();
}

function selectAllLaboratories() {
    selectedLaboratories = new Set(allLaboratories);

    renderLaboratoryFilter();
    applyLaboratoryFilter();
}

function clearAllLaboratories() {
    selectedLaboratories.clear();

    renderLaboratoryFilter();
    applyLaboratoryFilter();
}

function hasSelectedLaboratory(research) {
    const researchLaboratories = [
        ...normalizeLaboratories(research.idealLaboratory),
        ...normalizeLaboratories(research.usableLaboratory)
    ];

    if (researchLaboratories.length === 0) {
        return true;
    }

    return researchLaboratories.some(laboratory =>
        selectedLaboratories.has(laboratory)
    );
}

function applyLaboratoryFilter() {
    const nodes = elements.nodes.querySelectorAll(
        ".research-node"
    );

    nodes.forEach(node => {
        const research = getResearch(
            node.dataset.researchId
        );

        if (!research) {
            return;
        }

        node.classList.toggle(
            "lab-dimmed",
            !hasSelectedLaboratory(research)
        );
    });

    const tree = getCurrentTree();

    if (tree) {
        drawConnections(tree.researches || []);
    }
}

// Fandom JSONP betöltés

function loadWikiJsonp() {
    const apiUrls = [
        CONFIG.apiUrl,
        "https://pinguana.fandom.com/hu/api.php"
    ];

    function tryEndpoint(apiUrl) {
        return new Promise((resolve, reject) => {
            const callbackName =
                "__pinguanaWikiCallback_" +
                Date.now() +
                "_" +
                Math.floor(Math.random() * 100000);

            const url = new URL(apiUrl);

            url.search = new URLSearchParams({
                action: "parse",
                page: CONFIG.apiPage,
                prop: "text",
                format: "json",
                callback: callbackName
            }).toString();

            const script = document.createElement("script");
            script.src = url.toString();
            script.async = true;

            let finished = false;

            const timeout = setTimeout(() => {
                cleanup();

                reject(
                    new Error(
                        "Az API-kérés időtúllépés miatt megszakadt."
                    )
                );
            }, 15000);

            function cleanup() {
                if (finished) return;

                finished = true;
                clearTimeout(timeout);
                script.remove();
                delete window[callbackName];
            }

            window[callbackName] = data => {
                cleanup();
                resolve(data);
            };

            script.onerror = () => {
                cleanup();

                reject(
                    new Error(
                        "Az API-végpont nem töltődött be: " +
                        apiUrl
                    )
                );
            };

            document.head.appendChild(script);
        });
    }

    return (async () => {
        let lastError = null;

        for (const apiUrl of apiUrls) {
            try {
                return await tryEndpoint(apiUrl);
            } catch (error) {
                lastError = error;

                console.warn(
                    "A Fandom API-végpont nem működött:",
                    apiUrl,
                    error
                );
            }
        }

        throw new Error(
            "A Pinguána Wiki API egyik címe sem tölthető be. " +
            (lastError ? lastError.message : "")
        );
    })();
}

// Adatbázis betöltése

async function loadDatabase() {
    elements.status.textContent =
        "Pinguána Wiki-adatok betöltése...";

    elements.reloadButton.disabled = true;

    try {
        const result = await loadWikiJsonp();

        if (result.error) {
            throw new Error(
                result.error.info || "Fandom API-hiba."
            );
        }

        if (!result.parse || !result.parse.text) {
            throw new Error(
                "A Fandom API nem adott vissza feldolgozható adatot."
            );
        }

        const html =
            typeof result.parse.text === "string"
                ? result.parse.text
                : result.parse.text["*"];

        if (!html) {
            throw new Error(
                "A Fandom API üres oldalt adott vissza."
            );
        }

        const documentFromWiki =
            new DOMParser().parseFromString(
                html,
                "text/html"
            );

        const jsonText =
            documentFromWiki.body.textContent.trim();

        if (!jsonText) {
            throw new Error(
                "A Fandom API oldala nem tartalmaz JSON-adatot."
            );
        }

        database = JSON.parse(jsonText);

        validateDatabase();

        selectedTreeId =
            database.defaultTree ||
            database.trees[0]?.id;

        selectedResearchId = null;
        highlightedPath = [];

        closeFailedVariantsMenu();

        renderTreePicker();

        collectLaboratories();
        renderLaboratoryFilter();

        renderTree();

        elements.status.textContent =
            "Az adatok sikeresen betöltődtek a Pinguána Wikiről.";

        elements.lastUpdated.textContent =
            "Utoljára frissítve: " +
            new Date().toLocaleString("hu-HU");

    } catch (error) {
        console.error("Kutatási adatbázis hiba:", error);

        elements.status.textContent =
            "Nem sikerült betölteni az adatokat: " +
            error.message;

    } finally {
        elements.reloadButton.disabled = false;
    }
}

function validateDatabase() {
    if (
        !database ||
        !Array.isArray(database.researches)
    ) {
        throw new Error(
            "Hiányzik a researches adatlista."
        );
    }

    if (!Array.isArray(database.trees)) {
        throw new Error(
            "Hiányzik a trees adatlista."
        );
    }

    if (!Array.isArray(database.categories)) {
        database.categories = [];
    }
}

// Kutatási fa választó

function renderTreePicker() {
    elements.treeSelect.innerHTML = "";

    database.trees.forEach(tree => {
        const option = document.createElement("option");

        option.value = tree.id;
        option.textContent = tree.name;

        elements.treeSelect.appendChild(option);
    });

    elements.treeSelect.value = selectedTreeId;
}

// Kutatási fa kirajzolása

function renderTree() {
    const tree = getCurrentTree();

    if (!tree) {
        elements.status.textContent =
            "A kiválasztott kutatási fa nem található.";
        return;
    }

    closeFailedVariantsMenu();

    elements.treeTitle.textContent = tree.name;

    elements.treeDescription.textContent =
        "A kutatási fa elemei és kapcsolatai";

    elements.nodes.innerHTML = "";
    elements.connections.innerHTML = "";

    selectedResearchId = null;
    highlightedPath = [];

    showEmptyDetails();

    const entries = tree.researches || [];

    if (entries.length === 0) {
        elements.status.textContent =
            "Ez a kutatási fa még üres.";
        return;
    }

    const positions = calculatePositions(entries);

    const maxX =
        Math.max(...positions.map(p => p.x)) + 230;

    const maxY =
        Math.max(...positions.map(p => p.y)) + 150;

    elements.treeCanvas.style.position = "relative";
    elements.treeCanvas.style.width = maxX + "px";
    elements.treeCanvas.style.height = maxY + "px";

    elements.connections.style.position = "absolute";
    elements.connections.style.left = "0";
    elements.connections.style.top = "0";
    elements.connections.style.width = "100%";
    elements.connections.style.height = "100%";
    elements.connections.style.overflow = "visible";
    elements.connections.style.pointerEvents = "none";
    elements.connections.style.zIndex = "0";

    elements.nodes.style.position = "absolute";
    elements.nodes.style.left = "0";
    elements.nodes.style.top = "0";
    elements.nodes.style.width = "100%";
    elements.nodes.style.height = "100%";
    elements.nodes.style.zIndex = "1";

    elements.connections.setAttribute(
        "viewBox",
        `0 0 ${maxX} ${maxY}`
    );

    elements.connections.setAttribute(
        "preserveAspectRatio",
        "none"
    );

    elements.connections.setAttribute("width", maxX);
    elements.connections.setAttribute("height", maxY);

    drawNodes(entries, positions);

    requestAnimationFrame(() => {
        drawConnections(entries);
        updatePathHighlight(entries);
        applyLaboratoryFilter();
    });

    elements.status.textContent =
        entries.length + " kutatás ebben a fában.";
}

// Csomópontok mélységének kiszámítása

function calculatePositions(entries) {
    const entryIds = new Set(
        entries.map(entry => entry.researchId)
    );

    const depths = {};
    const visiting = new Set();

    function getDepth(id) {
        if (depths[id] !== undefined) {
            return depths[id];
        }

        if (visiting.has(id)) {
            return 0;
        }

        visiting.add(id);

        const entry = entries.find(item =>
            item.researchId === id
        );

        const prerequisites =
            (entry?.prerequisite || []).filter(
                parentId => entryIds.has(parentId)
            );

        let depth = 0;

        if (prerequisites.length > 0) {
            depth = Math.max(
                ...prerequisites.map(
                    parentId => getDepth(parentId) + 1
                )
            );
        }

        visiting.delete(id);
        depths[id] = depth;

        return depth;
    }

    entries.forEach(entry => {
        getDepth(entry.researchId);
    });

    const children = {};

    entries.forEach(entry => {
        children[entry.researchId] = [];
    });

    entries.forEach(entry => {
        (entry.prerequisite || []).forEach(parentId => {
            if (children[parentId]) {
                children[parentId].push(entry.researchId);
            }
        });
    });

    const leafPositions = {};
    let nextLeaf = 0;

    function getLeafPositions(id, path = new Set()) {
        if (leafPositions[id]) {
            return leafPositions[id];
        }

        if (path.has(id)) {
            return [nextLeaf++];
        }

        const nextPath = new Set(path);
        nextPath.add(id);

        const childIds = (children[id] || []).filter(
            childId => !nextPath.has(childId)
        );

        if (childIds.length === 0) {
            leafPositions[id] = [nextLeaf++];
            return leafPositions[id];
        }

        let positions = [];

        childIds.forEach(childId => {
            positions = positions.concat(
                getLeafPositions(childId, nextPath)
            );
        });

        leafPositions[id] = positions;
        return positions;
    }

    const roots = entries.filter(entry =>
        !(entry.prerequisite || []).some(
            parentId => entryIds.has(parentId)
        )
    );

    roots.forEach(entry => {
        getLeafPositions(entry.researchId);
    });

    entries.forEach(entry => {
        if (!leafPositions[entry.researchId]) {
            getLeafPositions(entry.researchId);
        }
    });

    return entries.map(entry => {
        const id = entry.researchId;
        const slots = leafPositions[id] || [nextLeaf++];

        const averageSlot =
            slots.reduce((sum, value) => sum + value, 0) /
            slots.length;

        return {
            id,
            x: 50 + depths[id] * 250,
            y: 50 + averageSlot * 120
        };
    });
}

// Legrövidebb útvonal keresése a gyökértől

function findShortestPath(entries, targetId) {
    const entryMap = new Map(
        entries.map(entry => [entry.researchId, entry])
    );

    if (!entryMap.has(targetId)) {
        return [];
    }

    const roots = entries
        .filter(entry =>
            !(entry.prerequisite || []).some(
                parentId => entryMap.has(parentId)
            )
        )
        .map(entry => entry.researchId);

    if (roots.length === 0) {
        return [];
    }

    const queue = [{
        id: targetId,
        path: [targetId]
    }];

    const visitedDepth = new Map();
    visitedDepth.set(targetId, 0);

    while (queue.length > 0) {
        const current = queue.shift();

        if (roots.includes(current.id)) {
            return current.path.reverse();
        }

        const entry = entryMap.get(current.id);

        const parents = (entry?.prerequisite || [])
            .filter(parentId => entryMap.has(parentId));

        for (const parentId of parents) {
            const nextDepth = current.path.length;

            if (
                visitedDepth.has(parentId) &&
                visitedDepth.get(parentId) <= nextDepth
            ) {
                continue;
            }

            visitedDepth.set(parentId, nextDepth);

            queue.push({
                id: parentId,
                path: [...current.path, parentId]
            });
        }
    }

    return [];
}

// SVG-koordinátává alakítás

function screenPointToSvg(svg, screenX, screenY) {
    const matrix = svg.getScreenCTM();

    if (!matrix) {
        return null;
    }

    const point = svg.createSVGPoint();

    point.x = screenX;
    point.y = screenY;

    return point.matrixTransform(matrix.inverse());
}

// Vonalak rajzolása

function drawConnections(entries) {
    const svg = elements.connections;

    svg.innerHTML = "";

    const pathEdges = new Set();

    for (let i = 0; i < highlightedPath.length - 1; i++) {
        pathEdges.add(
            highlightedPath[i] + "->" +
            highlightedPath[i + 1]
        );
    }

    entries.forEach(entry => {
        const childNode = elements.nodes.querySelector(
            `[data-research-id="${CSS.escape(entry.researchId)}"]`
        );

        if (!childNode) {
            return;
        }

        (entry.prerequisite || []).forEach(parentId => {
            const parentNode = elements.nodes.querySelector(
                `[data-research-id="${CSS.escape(parentId)}"]`
            );

            if (!parentNode) {
                return;
            }

            const parentRect =
                parentNode.getBoundingClientRect();

            const childRect =
                childNode.getBoundingClientRect();

            const start = screenPointToSvg(
                svg,
                parentRect.right,
                parentRect.top + parentRect.height / 2
            );

            const end = screenPointToSvg(
                svg,
                childRect.left,
                childRect.top + childRect.height / 2
            );

            if (!start || !end) {
                return;
            }

            const path = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path"
            );

            let pathData;

            if (Math.abs(start.y - end.y) < 1) {
                pathData =
                    `M ${start.x} ${start.y} H ${end.x}`;
            } else {
                const middleX = (start.x + end.x) / 2;

                pathData = [
                    `M ${start.x} ${start.y}`,
                    `H ${middleX}`,
                    `V ${end.y}`,
                    `H ${end.x}`
                ].join(" ");
            }

            path.setAttribute("d", pathData);

            const isHighlighted =
                pathEdges.has(parentId + "->" + entry.researchId);

            path.setAttribute(
                "class",
                isHighlighted
                    ? "connection connection-highlighted"
                    : "connection"
            );

            path.setAttribute("fill", "none");

            path.setAttribute(
                "stroke",
                isHighlighted ? "#f0a52b" : "#8994a5"
            );

            path.setAttribute(
                "stroke-width",
                isHighlighted ? "6" : "3"
            );

            path.setAttribute("stroke-linecap", "round");
            path.setAttribute("stroke-linejoin", "round");

            const parentDimmed =
                parentNode.classList.contains("lab-dimmed");

            const childDimmed =
                childNode.classList.contains("lab-dimmed");

            const pathDimmed =
                highlightedPath.length > 0 && !isHighlighted;

            const laboratoryDimmed =
                parentDimmed || childDimmed;

            const dimmed =
                !isHighlighted && (pathDimmed || laboratoryDimmed);

            path.classList.toggle(
                "connection-dimmed",
                dimmed
            );

            path.setAttribute(
                "opacity",
                isHighlighted ? "1" : (dimmed ? "0.12" : "0.8")
            );

            svg.appendChild(path);
        });
    });
}

// Csomópontok kirajzolása

function drawNodes(entries, positions) {
    elements.nodes.innerHTML = "";

    entries.forEach(entry => {
        const research = getResearch(entry.researchId);

        if (!research) {
            return;
        }

        const position = positions.find(item =>
            item.id === entry.researchId
        );

        if (!position) {
            return;
        }

        const category = getCategory(research.category);

        const node = document.createElement("button");

        node.type = "button";
        node.className = "research-node";
        node.textContent = missing(research.name);

        node.style.position = "absolute";
        node.style.left = position.x + "px";
        node.style.top = position.y + "px";
        node.style.zIndex = "2";

        node.style.backgroundColor = category.color;
        node.style.color = category.textColor;

        node.dataset.researchId = research.id;

        node.addEventListener("click", event => {
            event.stopPropagation();

            showResearch(research.id, entry);

            const variants = getFailedVariants(research);

            if (variants.length === 0) {
                closeFailedVariantsMenu();
                return;
            }

            if (openFailedVariantsId === research.id) {
                closeFailedVariantsMenu();
                return;
            }

            renderFailedVariants(
                research,
                position,
                node
            );
        });

        elements.nodes.appendChild(node);
    });
}

// Kiemelés frissítése

function updatePathHighlight(entries) {
    const nodes = elements.nodes.querySelectorAll(
        ".research-node"
    );

    const pathSet = new Set(highlightedPath);

    nodes.forEach(node => {
        const id = node.dataset.researchId;
        const onPath = pathSet.has(id);

        node.classList.toggle(
            "path-highlighted",
            onPath
        );

        node.classList.toggle(
            "path-dimmed",
            highlightedPath.length > 0 && !onPath
        );

        node.classList.toggle(
            "selected",
            id === selectedResearchId
        );
    });

    drawConnections(entries);
}

// Üres adatlap

function showEmptyDetails() {
    elements.emptyDetails.hidden = false;
    elements.researchDetails.hidden = true;
}

// Kijelölés törlése

function clearSelection() {
    selectedResearchId = null;
    highlightedPath = [];

    closeFailedVariantsMenu();

    showEmptyDetails();

    const tree = getCurrentTree();

    if (tree) {
        updatePathHighlight(tree.researches || []);
        applyLaboratoryFilter();
    }
}

// Listaelem létrehozása

function addListItem(list, text) {
    const li = document.createElement("li");
    li.textContent = text;
    list.appendChild(li);
}

// Laboratóriumlista megjelenítése az adatlapban

function setLaboratoryDetail(listId, groupId, value) {
    const list = document.getElementById(listId);

    list.innerHTML = "";

    const laboratories = normalizeLaboratories(value);

    if (laboratories.length === 0) {
        addListItem(list, "Adat hiányos");
        setGroup(groupId, true);
        return;
    }

    laboratories.forEach(laboratory => {
        addListItem(list, laboratory);
    });

    setGroup(groupId, true);
}

// Alapanyagok megjelenítése

function setMaterials(value) {
    const materials = document.getElementById(
        "detailMaterials"
    );

    materials.innerHTML = "";

    if (isZero(value)) {
        setGroup("detailMaterialsGroup", false);
        return;
    }

    if (Array.isArray(value)) {
        const materialList = value.filter(material =>
            !isZero(material) &&
            material !== undefined &&
            material !== null &&
            material !== ""
        );

        if (materialList.length === 0) {
            if (value.length > 0) {
                setGroup("detailMaterialsGroup", false);
            } else {
                addListItem(materials, "Adat hiányos");
                setGroup("detailMaterialsGroup", true);
            }

            return;
        }

        materialList.forEach(material => {
            addListItem(materials, material);
        });

        setGroup("detailMaterialsGroup", true);
        return;
    }

    if (isMissing(value)) {
        addListItem(materials, "Adat hiányos");
    } else {
        addListItem(materials, value);
    }

    setGroup("detailMaterialsGroup", true);
}

// Kutatás adatlapja

function showResearch(id, treeEntry) {
    const research = getResearch(id);

    if (!research) {
        return;
    }

    selectedResearchId = id;

    const tree = getCurrentTree();
    const entries = tree?.researches || [];

    highlightedPath = findShortestPath(entries, id);

    updatePathHighlight(entries);

    const category = getCategory(research.category);

    const categoryElement =
        document.getElementById("detailCategory");

    if (isZero(research.category)) {
        categoryElement.hidden = true;
    } else {
        categoryElement.hidden = false;
        categoryElement.textContent = missing(category.name);
        categoryElement.style.backgroundColor = category.color;
        categoryElement.style.color = category.textColor;
    }

    setGroup(
        "detailCategoryGroup",
        !isZero(research.category)
    );

    document.getElementById(
        "detailCategoryName"
    ).textContent = missing(research.category);

    elements.emptyDetails.hidden = true;
    elements.researchDetails.hidden = false;

    document.getElementById(
        "detailName"
    ).textContent = missing(research.name);

    setTextField(
        "detailDescription",
        "detailDescriptionGroup",
        research.description
    );

    setTextField(
        "detailTime",
        "detailTimeGroup",
        research.researchTime
    );

    setTextField(
        "detailCondition",
        "detailConditionGroup",
        research.condition
    );

    setTextField(
        "detailCost",
        "detailCostGroup",
        research.cost
    );

    // Kép

    const image =
        document.getElementById("detailImage");

    if (isZero(research.image)) {
        image.hidden = true;
        image.removeAttribute("src");
        image.onerror = null;
    } else {
        image.hidden = false;

        image.onerror = () => {
            image.onerror = null;
            image.src = CONFIG.fallbackImage;
        };

        image.src =
            research.image || CONFIG.fallbackImage;
    }

    // Alapanyagok

    setMaterials(research.materials);

    // Ideális laboratórium

    setLaboratoryDetail(
        "detailIdealLaboratory",
        "detailIdealLaboratoryGroup",
        research.idealLaboratory
    );

    // Használható laboratórium

    setLaboratoryDetail(
        "detailUsableLaboratory",
        "detailUsableLaboratoryGroup",
        research.usableLaboratory
    );

    // Kutatási előfeltételek

    const prerequisites =
        document.getElementById("detailPrerequisites");

    prerequisites.innerHTML = "";

    const prerequisiteIds =
        treeEntry?.prerequisite || [];

    if (prerequisiteIds.length > 0) {
        prerequisiteIds.forEach(parentId => {
            const parent = getResearch(parentId);

            addListItem(
                prerequisites,
                parent
                    ? missing(parent.name)
                    : "Adat hiányos"
            );
        });
    } else {
        addListItem(
            prerequisites,
            "Nincs előfeltétel – kezdő kutatás."
        );
    }

    setGroup("detailPrerequisitesGroup", true);
}

// Kutatási fa váltása

elements.treeSelect.addEventListener(
    "change",
    event => {
        selectedTreeId = event.target.value;

        closeFailedVariantsMenu();

        collectLaboratories();
        renderLaboratoryFilter();

        renderTree();
    }
);

// Adatok újratöltése

elements.reloadButton.addEventListener(
    "click",
    loadDatabase
);

// Laborok kijelölése

elements.selectAllLaboratories.addEventListener(
    "click",
    selectAllLaboratories
);

elements.clearAllLaboratories.addEventListener(
    "click",
    clearAllLaboratories
);

// Kattintás a fa üres területére: kijelölés törlése

elements.treeViewport.addEventListener(
    "click",
    event => {
        if (
            !event.target.closest(".research-node") &&
            !event.target.closest(".failed-variants-menu")
        ) {
            clearSelection();
        }
    }
);

// Átméretezéskor vonalak újrarajzolása

window.addEventListener("resize", () => {
    if (!database || !getCurrentTree()) {
        return;
    }

    requestAnimationFrame(() => {
        drawConnections(
            getCurrentTree().researches || []
        );
    });
});

// Indítás

loadDatabase();
