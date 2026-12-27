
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

    applyLaboratoryFilter();
}

// Minden labor kijelölése

function selectAllLaboratories() {
    selectedLaboratories = new Set(allLaboratories);

    renderLaboratoryFilter();
    applyLaboratoryFilter();
}

// Minden labor kijelölésének törlése

function clearAllLaboratories() {
    selectedLaboratories.clear();

    renderLaboratoryFilter();
    applyLaboratoryFilter();
}

// Megnézi, hogy egy kutatás laborjai közül van-e kijelölt.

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

// Laboratóriumszűrés alkalmazása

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

        const visible = hasSelectedLaboratory(research);

        node.classList.toggle(
            "lab-dimmed",
            !visible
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
        selectedFailedVariantId = null;
        highlightedPath = [];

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

    elements.treeTitle.textContent = tree.name;

    elements.treeDescription.textContent =
        "A kutatási fa elemei és kapcsolatai";

    elements.nodes.innerHTML = "";
    elements.connections.innerHTML = "";

    selectedResearchId = null;
    selectedFailedVariantId = null;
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

// KUTATÁSI POZÍCIÓK KISZÁMÍTÁSA
// A gyökércsomópontok külön pozíciót kapnak.
// A közös leszármazottak több ágon is figyelembe vehetők,
// így a fölöttük lévő csomópontok középre kerülnek.

function calculatePositions(entries) {
    const entryIds = new Set(
        entries.map(entry => entry.researchId)
    );

    const entryMap = new Map(
        entries.map(entry => [entry.researchId, entry])
    );

    const depths = new Map();
    const visitingDepth = new Set();

    // Mélység meghatározása az előfeltételek alapján.

    function getDepth(id) {
        if (depths.has(id)) {
            return depths.get(id);
        }

        if (visitingDepth.has(id)) {
            return 0;
        }

        visitingDepth.add(id);

        const entry = entryMap.get(id);

        const prerequisites = (entry?.prerequisite || [])
            .filter(parentId => entryIds.has(parentId));

        let depth = 0;

        if (prerequisites.length > 0) {
            depth = Math.max(
                ...prerequisites.map(parentId =>
                    getDepth(parentId) + 1
                )
            );
        }

        visitingDepth.delete(id);
        depths.set(id, depth);

        return depth;
    }

    entries.forEach(entry => {
        getDepth(entry.researchId);
    });

    // Gyermekkapcsolatok létrehozása.

    const children = new Map();

    entries.forEach(entry => {
        children.set(entry.researchId, []);
    });

    entries.forEach(entry => {
        const childId = entry.researchId;

        (entry.prerequisite || []).forEach(parentId => {
            if (children.has(parentId)) {
                children.get(parentId).push(childId);
            }
        });
    });

    // Minden csomóponthoz összegyűjtjük a hozzá tartozó
    // függőleges pozíciókat.
    //
    // Fontos: itt nem használunk globális memoizálást.
    // Egy közös leszármazottat minden szülői ágon külön
    // figyelembe veszünk, majd a pozícióit átlagoljuk.

    const slotAssignments = new Map();

    entries.forEach(entry => {
        slotAssignments.set(entry.researchId, []);
    });

    let nextLeaf = 0;

    function addSlot(id, slot) {
        if (!slotAssignments.has(id)) {
            slotAssignments.set(id, []);
        }

        slotAssignments.get(id).push(slot);
    }

    function assignSubtree(id, currentPath = new Set()) {
        // Ciklikus kapcsolat elleni védelem.

        if (currentPath.has(id)) {
            const slot = nextLeaf++;
            addSlot(id, slot);
            return [slot];
        }

        const nextPath = new Set(currentPath);
        nextPath.add(id);

        const childIds = (children.get(id) || [])
            .filter(childId => !nextPath.has(childId));

        // Levélcsomópont.

        if (childIds.length === 0) {
            const slot = nextLeaf++;
            addSlot(id, slot);
            return [slot];
        }

        // A gyermekágak pozícióinak összegyűjtése.

        let descendantSlots = [];

        childIds.forEach(childId => {
            const childSlots = assignSubtree(
                childId,
                nextPath
            );

            descendantSlots = descendantSlots.concat(
                childSlots
            );
        });

        // A szülő a leszármazottai közé kerül.

        const averageSlot =
            descendantSlots.reduce(
                (sum, slot) => sum + slot,
                0
            ) / descendantSlots.length;

        addSlot(id, averageSlot);

        return descendantSlots;
    }

    // Előfeltétel nélküli csomópontok megkeresése.

    const roots = entries.filter(entry =>
        !(entry.prerequisite || []).some(
            parentId => entryIds.has(parentId)
        )
    );

    // Minden gyökér saját bejárást kap.
    // Ez biztosítja, hogy két külön gyökér ne kerüljön
    // automatikusan ugyanarra a függőleges pozícióra.

    roots.forEach(entry => {
        assignSubtree(entry.researchId);
    });

    // Az esetlegesen gyökérből nem elérhető elemek kezelése.

    entries.forEach(entry => {
        const id = entry.researchId;

        if (
            !slotAssignments.has(id) ||
            slotAssignments.get(id).length === 0
        ) {
            assignSubtree(id);
        }
    });

    // A végleges pozíciók kiszámítása.

    const verticalGap = 120;

    return entries.map(entry => {
        const id = entry.researchId;
        const assignedSlots = slotAssignments.get(id) || [0];

        const averageSlot =
            assignedSlots.reduce(
                (sum, slot) => sum + slot,
                0
            ) / assignedSlots.length;

        return {
            id,
            x: 50 + (depths.get(id) || 0) * 250,
            y: 50 + averageSlot * verticalGap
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

// Sikertelen változatok listájának bezárása

function closeAllFailedVariantLists() {
    elements.nodes
        .querySelectorAll(".failed-variants-list")
        .forEach(list => {
            list.hidden = true;
        });

    elements.nodes
        .querySelectorAll(".research-node-wrapper")
        .forEach(wrapper => {
            wrapper.style.zIndex = "2";
        });
}

// Sikertelen változatok kijelölésének törlése

function clearFailedVariantSelection() {
    selectedFailedVariantId = null;

    elements.nodes
        .querySelectorAll(".failed-variant-option")
        .forEach(button => {
            button.classList.remove("active");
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

        const wrapper = document.createElement("div");

        wrapper.className = "research-node-wrapper";
        wrapper.style.position = "absolute";
        wrapper.style.left = position.x + "px";
        wrapper.style.top = position.y + "px";
        wrapper.style.width = "170px";
        wrapper.style.overflow = "visible";
        wrapper.style.zIndex = "2";

        // Kutatási tag

        const node = document.createElement("button");

        node.type = "button";
        node.className = "research-node";
        node.textContent = missing(research.name);

        node.style.position = "relative";
        node.style.left = "0";
        node.style.top = "0";
        node.style.width = "100%";
        node.style.zIndex = "2";

        node.style.backgroundColor = category.color;
        node.style.color = category.textColor;

        node.dataset.researchId = research.id;

        // Változatok felismerése

        const variants = Array.isArray(research.failedVariants)
            ? research.failedVariants.filter(variant =>
                variant &&
                typeof variant === "object" &&
                !isMissing(variant.id)
            )
            : [];

        // Lenyíló lista

        const variantList = document.createElement("div");

        variantList.className = "failed-variants-list";
        variantList.style.backgroundColor =
            darkenColor(category.color);

        variantList.hidden = true;

        variants.forEach(variant => {
            const variantButton = document.createElement("button");

            variantButton.type = "button";
            variantButton.className = "failed-variant-option";
            variantButton.textContent = missing(variant.name);
            variantButton.dataset.variantId = variant.id;

            variantButton.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();

                variantList
                    .querySelectorAll(".failed-variant-option")
                    .forEach(option => {
                        option.classList.remove("active");
                    });

                variantButton.classList.add("active");

                showResearch(
                    research.id,
                    entry,
                    variant
                );
            });

            variantList.appendChild(variantButton);
        });

        // Kutatási tag kattintása

        node.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            const wasOpen = !variantList.hidden;

            closeAllFailedVariantLists();
            clearFailedVariantSelection();

            showResearch(research.id, entry);

            if (variants.length > 0) {
                variantList.hidden = wasOpen;

                wrapper.style.zIndex =
                    wasOpen ? "2" : "9999";
            }
        });

        wrapper.appendChild(node);

        if (variants.length > 0) {
            wrapper.appendChild(variantList);
        }

        elements.nodes.appendChild(wrapper);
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
    selectedFailedVariantId = null;
    highlightedPath = [];

    closeAllFailedVariantLists();
    clearFailedVariantSelection();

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

function showResearch(id, treeEntry, failedVariant = null) {
    const originalResearch = getResearch(id);

    if (!originalResearch) {
        return;
    }

    const research = failedVariant
        ? {
            ...originalResearch,
            ...failedVariant,
            id: originalResearch.id,
            failedVariants: originalResearch.failedVariants
        }
        : originalResearch;

    selectedResearchId = id;
    selectedFailedVariantId =
        failedVariant ? failedVariant.id : null;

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
        if (!event.target.closest(".research-node-wrapper")) {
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
