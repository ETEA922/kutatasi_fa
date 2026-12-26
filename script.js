
/* Legrövidebb kutatási útvonal kiemelése */

.research-node.path-highlighted {
    outline: 4px solid #f0a52b;
    outline-offset: 4px;

    filter: brightness(1.12);

    box-shadow:
        0 0 0 7px rgba(240, 165, 43, 0.22),
        0 5px 12px rgba(45, 30, 12, 0.25);

    z-index: 5 !important;
}

.research-node.path-dimmed {
    filter: grayscale(0.55) brightness(0.8);
    opacity: 0.42;
}

.connection-highlighted {
    stroke: #f0a52b !important;
    stroke-width: 6px !important;
    filter: drop-shadow(0 0 3px rgba(240, 165, 43, 0.55));
}
