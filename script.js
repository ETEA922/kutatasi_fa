const CONFIG = {
    apiUrl: "https://pinguana.fandom.com/hu/api.php",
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

function missing(value) {
    if (value === undefined || value === null || value === "") {
        return "Adat hiányos";
    }
    return value;
}

function getCategory(name) {
    return database.categories.find(category =>
        category.name === name
    ) || {
        name: name || "Hadászati fejlesztés",
        color: "#dc4545",
        textColor: "#ffffff"
    };
}

function getResearch(id) {
    return database.researches.find(item => item.id === id);
}

function getCurrentTree() {
    return database.trees.find(tree => tree.id === selectedTreeId);
}

async function loadDatabase() {
    elements.status.textContent = "Fandom-adatok betöltése...";

    try {
        const url = new URL(CONFIG.apiUrl);

        url.search = new URLSearchParams({
            action: "parse",
            page: CONFIG.apiPage,
            prop: "text",
            format: "json",
            origin: "*"
        });

        const response = await fetch(url.toString());

        if (!response.ok) {
            throw new Error("A Fandom API nem érhető el.");
        }

        const result = await response.json();

        if (!result.parse || !result.parse.text) {
            throw new Error("A Fandom-oldal nem adott vissza adatot.");
        }

        const html = result.parse.text["*"];
        const documentFromWiki = new DOMParser().parseFromString(
            html,
            "text/html"
        );

        const jsonText = documentFromWiki.body.textContent.trim();

        database = JSON.parse(jsonText);

        validateDatabase();

        selectedTreeId =
            database.defaultTree ||
            database.trees[0]?.id;

        renderTreePicker();
        renderTree();

        elements.status.textContent =
            "Az adatok sikeresen betöltődtek a Fandomról.";

        elements.lastUpdated.textContent =
            "Utoljára frissítve: " +
            new Date().toLocaleString("hu-HU");

    } catch (error) {
        console.error(error);

        elements.status.textContent =
            "Nem sikerült betölteni az adatokat: " + error.message;
    }
}

function validateDatabase() {
    if (!database || !Array.isArray(database.researches)) {
        throw new Error("Hiányzik a researches adatlista.");
    }

    if (!Array.isArray(database.trees)) {
        throw new Error("Hiányzik a trees adatlista.");
    }

    if (!Array.isArray(database.categories)) {
        database.categories = [];
    }
}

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

function renderTree() {
    const tree = getCurrentTree();

    if (!tree) {
        elements.status.textContent = "A kiválasztott kutatási fa nem található.";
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
        elements.status.textContent = "Ez a kutatási fa még üres.";
        return;
    }

    const positions = calculatePositions(entries);

    const maxX = Math.max(...positions.map(p => p.x)) + 230;
    const maxY = Math.max(...positions.map(p => p.y)) + 150;

    elements.treeCanvas.style.width = maxX + "px";
    elements.treeCanvas.style.height = maxY + "px";

    elements.connections.setAttribute("viewBox", `0 0 ${maxX} ${maxY}`);

    drawConnections(entries, positions);
    drawNodes(entries, positions);

    elements.status.textContent =
        entries.length + " kutatás ebben a fában.";
}

function calculatePositions(entries) {
    const entryIds = new Set(entries.map(entry => entry.researchId));
    const depths = {};
    const visiting = new Set();

    function getDepth(id) {
        if (depths[id] !== undefined) return depths[id];
        if (visiting.has(id)) return 0;

        visiting.add(id);

        const entry = entries.find(item => item.researchId === id);
        const prerequisites = (entry?.prerequisite || [])
            .filter(parentId => entryIds.has(parentId));

        let depth = 0;

        if (prerequisites.length > 0) {
            depth = Math.max(
                ...prerequisites.map(parentId => getDepth(parentId) + 1)
            );
        }

        visiting.delete(id);
        depths[id] = depth;

        return depth;
    }

    entries.forEach(entry => getDepth(entry.researchId));

    const groups = {};

    entries.forEach(entry => {
        const depth = depths[entry.researchId];

        if (!groups[depth]) groups[depth] = [];
        groups[depth].push(entry);
    });

    const positions = [];

    Object.keys(groups).forEach(depthKey => {
        const depth = Number(depthKey);
        const group = groups[depth];

        group.forEach((entry, index) => {
            positions.push({
                id: entry.researchId,
                x: 50 + depth * 250,
                y: 50 + index * 120
            });
        });
    });

    return positions;
}

function drawConnections(entries, positions) {
    entries.forEach(entry => {
        const target = positions.find(
            position => position.id === entry.researchId
        );

        (entry.prerequisite || []).forEach(parentId => {
            const parent = positions.find(
                position => position.id === parentId
            );

            if (!parent || !target) return;

            const startX = parent.x + 170;
            const startY = parent.y + 29;
            const endX = target.x;
            const endY = target.y + 29;
            const middleX = (startX + endX) / 2;

            const path = document.createElementNS(
                "http://www.w3.org/2000/svg",
                "path"
            );

            path.setAttribute(
                "d",
                `M ${startX} ${startY}
                 C ${middleX} ${startY},
                   ${middleX} ${endY},
                   ${endX} ${endY}`
            );

            path.setAttribute("class", "connection");
            elements.connections.appendChild(path);
        });
    });
}

function drawNodes(entries, positions) {
    entries.forEach(entry => {
        const research = getResearch(entry.researchId);

        if (!research) return;

        const position = positions.find(
            item => item.id === entry.researchId
        );

        const category = getCategory(research.category);
        const node = document.createElement("button");

        node.type = "button";
        node.className = "research-node";
        node.textContent = missing(research.name);

        node.style.left = position.x + "px";
        node.style.top = position.y + "px";
        node.style.backgroundColor = category.color;
        node.style.color = category.textColor;

        node.addEventListener("click", () => {
            showResearch(research.id, entry);
        });

        node.dataset.researchId = research.id;

        elements.nodes.appendChild(node);
    });
}

function showEmptyDetails() {
    elements.emptyDetails.hidden = false;
    elements.researchDetails.hidden = true;
}

function showResearch(id, treeEntry) {
    const research = getResearch(id);

    if (!research) return;

    selectedResearchId = id;

    document.querySelectorAll(".research-node").forEach(node => {
        node.classList.toggle(
            "selected",
            node.dataset.researchId === id
        );
    });

    const category = getCategory(research.category);

    elements.emptyDetails.hidden = true;
    elements.researchDetails.hidden = false;

    const categoryElement = document.getElementById("detailCategory");

    categoryElement.textContent = missing(category.name);
    categoryElement.style.backgroundColor = category.color;
    categoryElement.style.color = category.textColor;

    document.getElementById("detailName").textContent =
        missing(research.name);

    document.getElementById("detailDescription").textContent =
        missing(research.description);

    document.getElementById("detailCost").textContent =
        missing(research.cost);

    document.getElementById("detailLaboratory").textContent =
        missing(research.laboratory);

    document.getElementById("detailCategoryName").textContent =
        missing(research.category);

    const image = document.getElementById("detailImage");

    image.onerror = () => {
        image.onerror = null;
        image.src = CONFIG.fallbackImage;
    };

    image.src = research.image || CONFIG.fallbackImage;

    const materials = document.getElementById("detailMaterials");
    materials.innerHTML = "";

    if (Array.isArray(research.materials) && research.materials.length) {
        research.materials.forEach(material => {
            const li = document.createElement("li");
            li.textContent = material;
            materials.appendChild(li);
        });
    } else {
        addListItem(materials, "Adat hiányos");
    }

    const prerequisites = document.getElementById("detailPrerequisites");
    prerequisites.innerHTML = "";

    const prerequisiteIds = treeEntry.prerequisite || [];

    if (prerequisiteIds.length) {
        prerequisiteIds.forEach(parentId => {
            const parent = getResearch(parentId);
            addListItem(
                prerequisites,
                parent ? parent.name : "Adat hiányos"
            );
        });
    } else {
        addListItem(prerequisites, "Nincs előfeltétel – kezdő kutatás.");
    }
}

function addListItem(list, text) {
    const li = document.createElement("li");
    li.textContent = text;
    list.appendChild(li);
}

elements.treeSelect.addEventListener("change", event => {
    selectedTreeId = event.target.value;
    renderTree();
});

elements.reloadButton.addEventListener("click", loadDatabase);

loadDatabase();
