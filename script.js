
const CONFIG = {
    apiUrl: "https://pinguana.fandom.com/api.php",
    apiPage: "Kutatási_adatbázis/API",
    fallbackImage: "assets/404_ERROR.png"
};

let database = null;
let selectedResearchId = null;
let selectedTreeId = null;

const elements = {
    treeSelect: document.getElementById("treeSelect"),
    treeTitle: document.getElementById("treeTitle"),
    treeDescription: document.getElementById("treeDescription"),
    status: document.getElementById("status"),
    treeCanvas: document.getElementById("treeCanvas"),
    nodes: document.getElementById("nodes"),
    connections: document.getElementById("connections"),
    emptyDetails: document.getElementById("emptyDetails"),
    researchDetails: document.getElementById("researchDetails"),
    reloadButton: document.getElementById("reloadButton"),
    lastUpdated: document.getElementById("lastUpdated")
};

// ZERO ellenőrzése
function isZero(value) {
    return (
        typeof value === "string" &&
        value.trim().toUpperCase() === "ZERO"
    );
}

// Hiányzó adatok kezelése
function missing(value) {
    if (
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return "Adat hiányos";
    }

    return value;
}

// Kategória megkeresése
function getCategory(name) {
    return database.categories.find(category =>
        category.name === name
    ) || {
        name: name || "Hadászati fejlesztés",
        color: "#dc4545",
        textColor: "#ffffff"
    };
}

// Kutatás megkeresése azonosító alapján
function getResearch(id) {
    return database.researches.find(item =>
        item.id === id
    );
}

// Aktuális kutatási fa megkeresése
function getCurrentTree() {
    return database.trees.find(tree =>
        tree.id === selectedTreeId
    );
}

// Egy adatlapcsoport megjelenítése vagy elrejtése
function setGroup(groupId, visible) {
    const group = document.getElementById(groupId);

    if (group) {
        group.hidden = !visible;
    }
}

// Egyszerű szöveges mező kezelése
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

    element.textContent = missing(value);
    setGroup(groupId, true);
}

// Fandom-adatok lekérése JSONP segítségével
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

// Teljes adatbázis betöltése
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

        renderTreePicker();
        renderTree();

        elements.status.textContent =
            "Az adatok sikeresen betöltődtek a Pinguána Wikiről.";

        elements.lastUpdated.textContent =
            "Utoljára frissítve: " +
            new Date().toLocaleString("hu-HU");

    } catch (error) {
        console.error(
            "Kutatási adatbázis hiba:",
            error
        );

        elements.status.textContent =
            "Nem sikerült betölteni az adatokat: " +
            error.message;

    } finally {
        elements.reloadButton.disabled = false;
    }
}

// Adatbázis ellenőrzése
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

// Kutatási fák választója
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

// Kutatási fa megjelenítése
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
    });

    elements.status.textContent =
        entries.length + " kutatás ebben a fában.";
}

// Csomópontok helyének kiszámítása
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

    const positions = [];

    entries.forEach(entry => {
        const id = entry.researchId;
        const slots = leafPositions[id] || [nextLeaf++];

        const averageSlot =
            slots.reduce((sum, value) => sum + value, 0) /
            slots.length;

        positions.push({
            id: id,
            x: 50 + depths[id] * 250,
            y: 50 + averageSlot * 120
        });
    });

    return positions;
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

// Összekötő vonalak kirajzolása
function drawConnections(entries) {
    const svg = elements.connections;

    svg.innerHTML = "";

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

            const middleX = (start.x + end.x) / 2;

            const path = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path"
            );

            path.setAttribute(
                "d",
                [
                    `M ${start.x} ${start.y}`,
                    `H ${middleX}`,
                    `V ${end.y}`,
                    `H ${end.x}`
                ].join(" ")
            );

            path.setAttribute("class", "connection");
            path.setAttribute("fill", "none");
            path.setAttribute("stroke", "#8994a5");
            path.setAttribute("stroke-width", "3");
            path.setAttribute("stroke-linecap", "square");
            path.setAttribute("stroke-linejoin", "round");

            svg.appendChild(path);
        });
    });
}

// Kutatási csomópontok kirajzolása
function drawNodes(entries, positions) {
    elements.nodes.innerHTML = "";

    entries.forEach(entry => {
        const research = getResearch(
            entry.researchId
        );

        if (!research) {
            return;
        }

        const position = positions.find(item =>
            item.id === entry.researchId
        );

        if (!position) {
            return;
        }

        const category = getCategory(
            research.category
        );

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

        node.addEventListener("click", () => {
            showResearch(research.id, entry);
        });

        elements.nodes.appendChild(node);
    });
}

// Üres adatlap megjelenítése
function showEmptyDetails() {
    elements.emptyDetails.hidden = false;
    elements.researchDetails.hidden = true;
}

// Kutatás adatlapjának megjelenítése
function showResearch(id, treeEntry) {
    const research = getResearch(id);

    if (!research) {
        return;
    }

    selectedResearchId = id;

    document.querySelectorAll(
        ".research-node"
    ).forEach(node => {
        node.classList.toggle(
            "selected",
            node.dataset.researchId === id
        );
    });

    elements.emptyDetails.hidden = true;
    elements.researchDetails.hidden = false;

    // Kategória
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

    // Kutatás neve
    document.getElementById(
        "detailName"
    ).textContent = missing(research.name);

    // Leírás
    setTextField(
        "detailDescription",
        "detailDescriptionGroup",
        research.description
    );

    // Kutatási idő
    setTextField(
        "detailTime",
        "detailTimeGroup",
        research.researchTime
    );

    // Különálló feltétel
    setTextField(
        "detailCondition",
        "detailConditionGroup",
        research.condition
    );

    // Kutatási ár
    setTextField(
        "detailCost",
        "detailCostGroup",
        research.cost
    );

    // Szükséges labor
    setTextField(
        "detailLaboratory",
        "detailLaboratoryGroup",
        research.laboratory
    );

    // Kutatási kép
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
    const materials =
        document.getElementById("detailMaterials");

    materials.innerHTML = "";

    if (isZero(research.materials)) {
        setGroup("detailMaterialsGroup", false);
    } else {
        const materialList =
            Array.isArray(research.materials)
                ? research.materials.filter(
                    material => !isZero(material)
                )
                : [];

        if (materialList.length === 0) {
            if (
                Array.isArray(research.materials) &&
                research.materials.length > 0
            ) {
                setGroup("detailMaterialsGroup", false);
            } else {
                addListItem(materials, "Adat hiányos");
                setGroup("detailMaterialsGroup", true);
            }
        } else {
            materialList.forEach(material => {
                addListItem(materials, material);
            });

            setGroup("detailMaterialsGroup", true);
        }
    }

    // Kutatási fa előfeltétele
    const prerequisites =
        document.getElementById("detailPrerequisites");

    prerequisites.innerHTML = "";

    const prerequisiteIds =
        treeEntry.prerequisite || [];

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

// Listaelem létrehozása
function addListItem(list, text) {
    const li = document.createElement("li");

    li.textContent = text;

    list.appendChild(li);
}

// Kutatási fa váltása
elements.treeSelect.addEventListener(
    "change",
    event => {
        selectedTreeId = event.target.value;

        renderTree();
    }
);

// Adatok újratöltése
elements.reloadButton.addEventListener(
    "click",
    loadDatabase
);

// Átméretezéskor a vonalak újraszámolása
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
