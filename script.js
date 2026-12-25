
:root {
    --background-start: #f4e6c5;
    --background-end: #e8d3a7;

    --text: #382817;

    --button: #765126;
    --button-border: #523817;
    --button-hover: #62421f;

    --panel: #fff8e5;
    --panel-border: #98713c;

    --highlight: #ead8b5;
    --inner-panel: #f5e8c9;

    --separator: #8a642d;

    --connection: #98713c;

    --shadow: 0 5px 16px rgba(67, 44, 16, 0.13);
}

* {
    box-sizing: border-box;
}

html {
    min-height: 100%;
}

body {
    min-height: 100vh;
    margin: 0;
    padding: 0;

    font-family: Georgia, "Times New Roman", serif;

    color: var(--text);

    background:
        linear-gradient(
            135deg,
            var(--background-start),
            var(--background-end)
        );

    background-attachment: fixed;
}

/* FEJLÉC */

.topbar {
    min-height: 94px;

    display: flex;
    align-items: center;
    justify-content: space-between;

    gap: 25px;

    padding: 18px 34px;

    background: var(--panel);

    border-bottom: 2px solid var(--separator);

    box-shadow: var(--shadow);
}

.brand {
    display: flex;
    flex-direction: column;
    gap: 3px;
}

.brand h1 {
    margin: 0;

    font-size: 30px;
    font-weight: bold;

    letter-spacing: 0.5px;
}

.brand span {
    font-size: 15px;
    opacity: 0.8;
}

/* KUTATÁSI FA VÁLASZTÓ */

.tree-picker {
    display: flex;
    align-items: center;
    gap: 12px;
}

.tree-picker label {
    font-size: 15px;
    font-weight: bold;
}

select {
    min-width: 190px;

    padding: 11px 14px;

    border: 1px solid var(--button-border);
    border-radius: 7px;

    background: var(--highlight);

    color: var(--text);

    font-family: inherit;
    font-size: 15px;

    cursor: pointer;
}

select:focus {
    outline: 2px solid var(--separator);
    outline-offset: 2px;
}

/* FŐ ELRENDEZÉS */

.layout {
    display: grid;

    grid-template-columns:
        minmax(0, 1fr)
        340px;

    gap: 22px;

    padding: 24px;

    align-items: start;
}

/* KUTATÁSI FA PANEL */

.tree-section {
    min-width: 0;

    padding: 20px;

    background: var(--panel);

    border: 1px solid var(--panel-border);
    border-radius: 12px;

    box-shadow: var(--shadow);
}

.section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;

    gap: 15px;

    padding-bottom: 15px;

    border-bottom: 1px solid var(--separator);
}

.section-heading h2 {
    margin: 0 0 5px;

    font-size: 24px;
}

.section-heading p {
    margin: 0;

    font-size: 14px;
    opacity: 0.8;
}

/* GOMBOK */

button {
    font-family: inherit;
}

#reloadButton {
    padding: 11px 16px;

    border: 1px solid var(--button-border);
    border-radius: 7px;

    background: var(--button);

    color: #ffffff;

    font-size: 14px;
    font-weight: bold;

    cursor: pointer;

    transition:
        background 0.2s ease,
        transform 0.2s ease;
}

#reloadButton:hover:not(:disabled) {
    background: var(--button-hover);
    transform: translateY(-1px);
}

#reloadButton:disabled {
    opacity: 0.55;
    cursor: wait;
}

/* ÁLLAPOTJELZÉS */

.status {
    margin: 14px 0;

    padding: 10px 13px;

    border: 1px solid var(--panel-border);
    border-radius: 7px;

    background: var(--inner-panel);

    font-size: 13px;
    line-height: 1.5;
}

/* KUTATÁSI FA NÉZET */

.tree-viewport {
    position: relative;

    width: 100%;
    height: 650px;

    overflow: auto;

    border: 1px solid var(--panel-border);
    border-radius: 9px;

    background-color: #f5e8c9;

    background-image:
        radial-gradient(
            rgba(138, 100, 45, 0.22) 1px,
            transparent 1px
        );

    background-size: 22px 22px;

    scrollbar-width: thin;
    scrollbar-color: var(--separator) var(--highlight);
}

.tree-canvas {
    position: relative;

    min-width: 100%;
    min-height: 100%;
}

/* SVG VONALAK */

.connections {
    position: absolute;

    top: 0;
    left: 0;

    z-index: 0;

    overflow: visible;

    pointer-events: none;
}

.connection {
    fill: none;

    stroke: var(--connection);
    stroke-width: 3px;

    stroke-linecap: round;
    stroke-linejoin: round;
}

/* CSOMÓPONTOK */

.nodes {
    position: absolute;

    top: 0;
    left: 0;

    z-index: 1;

    width: 100%;
    height: 100%;

    pointer-events: none;
}

.research-node {
    position: absolute;

    width: 170px;
    min-height: 58px;

    padding: 12px 15px;

    display: flex;
    align-items: center;
    justify-content: center;

    border: 2px solid rgba(255, 255, 255, 0.35);
    border-radius: 11px;

    font-size: 15px;
    font-weight: bold;

    text-align: center;

    cursor: pointer;

    pointer-events: auto;

    box-shadow:
        0 3px 7px rgba(45, 30, 12, 0.2),
        inset 0 1px 0 rgba(255, 255, 255, 0.2);

    transition:
        transform 0.15s ease,
        box-shadow 0.15s ease,
        filter 0.15s ease;
}

.research-node:hover {
    transform: translateY(-3px);

    filter: brightness(1.06);

    box-shadow:
        0 6px 12px rgba(45, 30, 12, 0.25),
        inset 0 1px 0 rgba(255, 255, 255, 0.2);
}

.research-node.selected {
    outline: 3px solid var(--button-border);
    outline-offset: 3px;

    box-shadow:
        0 0 0 5px rgba(138, 100, 45, 0.18),
        0 5px 12px rgba(45, 30, 12, 0.2);
}

/* JOBB OLDALI ADATLAP */

.details-panel {
    min-width: 0;

    padding: 20px;

    background: var(--panel);

    border: 1px solid var(--panel-border);
    border-radius: 12px;

    box-shadow: var(--shadow);
}

.empty-details {
    min-height: 300px;

    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;

    text-align: center;

    padding: 20px;
}

.empty-icon {
    width: 58px;
    height: 58px;

    display: flex;
    align-items: center;
    justify-content: center;

    margin-bottom: 15px;

    border-radius: 50%;

    background: var(--highlight);

    color: var(--button);

    font-size: 34px;
}

.empty-details h2 {
    margin: 0 0 10px;

    font-size: 21px;
}

.empty-details p {
    margin: 0;

    font-size: 14px;
    line-height: 1.6;

    opacity: 0.8;
}

/* KUTATÁS KATEGÓRIÁJA */

.detail-category {
    display: inline-block;

    margin-bottom: 15px;

    padding: 8px 13px;

    border-radius: 6px;

    font-size: 13px;
    font-weight: bold;
}

/* KUTATÁSI KÉP */

.detail-image {
    display: block;

    width: 100%;
    max-height: 210px;

    object-fit: contain;

    margin-bottom: 17px;

    border: 1px solid var(--panel-border);
    border-radius: 8px;

    background: var(--inner-panel);
}

/* KUTATÁS NEVE */

#detailName {
    margin: 0 0 18px;

    padding-bottom: 13px;

    border-bottom: 1px solid var(--separator);

    font-size: 23px;

    overflow-wrap: anywhere;
}

/* ADATLAP CSOPORTOK */

.detail-group {
    margin-top: 13px;

    padding: 13px;

    background: var(--inner-panel);

    border: 1px solid rgba(152, 113, 60, 0.55);
    border-radius: 8px;
}

.detail-group h3 {
    margin: 0 0 8px;

    font-size: 15px;

    color: var(--button-border);
}

.detail-group p {
    margin: 0;

    font-size: 14px;
    line-height: 1.6;

    overflow-wrap: anywhere;
}

.detail-group ul {
    margin: 0;
    padding-left: 21px;

    font-size: 14px;
    line-height: 1.7;
}

.detail-group li {
    padding-left: 3px;
    overflow-wrap: anywhere;
}

/* REJTETT ELEMEK */

[hidden] {
    display: none !important;
}

/* LÁBLÉC */

footer {
    display: flex;
    align-items: center;
    justify-content: space-between;

    gap: 15px;

    margin-top: 5px;
    padding: 17px 30px;

    border-top: 1px solid var(--separator);

    background: rgba(255, 248, 229, 0.7);

    font-size: 13px;
}

/* BILLENTYŰZETES FÓKUSZ */

button:focus-visible {
    outline: 3px solid var(--separator);
    outline-offset: 3px;
}

/* KISEBB KÉPERNYŐK */

@media (max-width: 1050px) {
    .layout {
        grid-template-columns:
            minmax(0, 1fr)
            300px;

        gap: 15px;

        padding: 16px;
    }

    .tree-section,
    .details-panel {
        padding: 15px;
    }
}

@media (max-width: 760px) {
    .topbar {
        align-items: stretch;
        flex-direction: column;

        padding: 17px 20px;
    }

    .tree-picker {
        align-items: stretch;
        flex-direction: column;
        gap: 7px;
    }

    .tree-picker select {
        width: 100%;
    }

    .layout {
        display: flex;
        flex-direction: column;

        padding: 12px;
    }

    .tree-section,
    .details-panel {
        width: 100%;
    }

    .tree-viewport {
        height: 520px;
    }

    .section-heading {
        align-items: flex-start;
        flex-direction: column;
    }

    #reloadButton {
        width: 100%;
    }

    footer {
        align-items: flex-start;
        flex-direction: column;

        padding: 15px 20px;
    }
}

@media (max-width: 420px) {
    .tree-section,
    .details-panel {
        padding: 12px;
    }

    .section-heading h2 {
        font-size: 21px;
    }

    .tree-viewport {
        height: 460px;
    }
}
