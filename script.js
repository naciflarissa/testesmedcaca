const casesData = {
    "Sun Jan 18 2026": {
        seed: 18,
        words: ["MENINGITE", "FEBRE", "CEFALEIA", "RIGIDEZ", "PUNÇÃO", "LÍQUOR", "GLICOSE", "BACTERIANA", "DEXAMETASONA", "VOMITOS"],
        text: "A <span class='hl'>MENINGITE</span> é uma inflamação das membranas que revestem o SNC. A tríade clássica inclui <span class='hl'>FEBRE</span>, <span class='hl'>CEFALEIA</span> e <span class='hl'>RIGIDEZ</span> de nuca. Frequentemente há <span class='hl'>VOMITOS</span> em jato. O diagnóstico exige <span class='hl'>PUNÇÃO</span> lombar para análise do <span class='hl'>LÍQUOR</span>. Na etiologia <span class='hl'>BACTERIANA</span>, observa-se redução da <span class='hl'>GLICOSE</span>. O uso de <span class='hl'>DEXAMETASONA</span> auxilia na redução de sequelas auditivas."
    },
    "Mon Jan 19 2026": {
        seed: 19,
        words: ["INFARTO", "SUDORESE", "TROPONINA", "DISPNEIA", "DOR", "ANGINA", "SUPRADESNIVEL", "CATETERISMO", "ASPIRINA", "ISQUEMIA"],
        text: "O <span class='hl'>INFARTO</span> agudo ocorre por <span class='hl'>ISQUEMIA</span> miocárdica persistente. A <span class='hl'>DOR</span> torácica pode vir acompanhada de <span class='hl'>SUDORESE</span> e <span class='hl'>DISPNEIA</span>. Diferente da <span class='hl'>ANGINA</span> estável, os sintomas não cessam ao repouso. No ECG, o <span class='hl'>SUPRADESNIVEL</span> de ST indica oclusão total. A <span class='hl'>TROPONINA</span> é o biomarcador de escolha. O tratamento imediato inclui <span class='hl'>ASPIRINA</span> e encaminhamento para <span class='hl'>CATETERISMO</span> precoce."
    }
};

const gridSize = 14;
const totalTime = 900;
let grid = [];
let isSelecting = false;
let startCell = null;
let foundWords = [];
let timeLeft = totalTime;
let timerInterval;
let currentSelectedDate = localStorage.getItem("MEDCACA_Date") || Object.keys(casesData)[0];
let isGameFinished = false;
const wordCoords = {}; 

function seededRandom(seed) {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
}

function init() {
    const daySelect = document.getElementById("day-select");
    const caseText = document.getElementById("case-text");
    if (!daySelect || !caseText) return;

    daySelect.innerHTML = "";
    Object.keys(casesData).forEach(date => {
        const opt = document.createElement("option");
        opt.value = date;
        opt.textContent = new Date(date).toLocaleDateString('pt-BR');
        if(date === currentSelectedDate) opt.selected = true;
        daySelect.appendChild(opt);
    });

    daySelect.onchange = (e) => {
        localStorage.setItem("MEDCACA_Date", e.target.value);
        window.location.reload();
    };

    const currentCase = casesData[currentSelectedDate];
    caseText.innerHTML = currentCase.text;
    
    generateGrid(currentCase.words, currentCase.seed);
    renderGrid();
    loadProgress();
}

function generateGrid(words, seed) {
    grid = Array(gridSize).fill(null).map(() => Array(gridSize).fill(''));
    let internalSeed = seed;

    words.forEach((word, index) => {
        let placed = false;
        let attempts = 0;
        // As duas últimas palavras da lista TENTARÃO ser diagonais
        const mustBeDiag = (index >= words.length - 2);

        while (!placed && attempts < 2000) {
            attempts++;
            // Se for uma das eleitas para diagonal, tenta diagonal nos primeiros 1000 intentos
            // Se não couber de jeito nenhum após 1000 tentativas, ela tenta H ou V para não travar o jogo
            let type;
            if (mustBeDiag && attempts < 1000) {
                type = 2; // Diagonal
            } else {
                // Alterna entre Horizontal (0) e Vertical (1)
                type = Math.floor(seededRandom(internalSeed++) * 2);
            }

            const isVert = type === 1, isHoriz = type === 0, isDiag = type === 2;
            const r = Math.floor(seededRandom(internalSeed++) * (gridSize - (isVert || isDiag ? word.length : 0)));
            const c = Math.floor(seededRandom(internalSeed++) * (isHoriz || isDiag ? gridSize - word.length : gridSize));

            let canPlace = true;
            let positions = [];
            for(let i=0; i<word.length; i++) {
                const row = r + (isVert || isDiag ? i : 0);
                const col = c + (isHoriz || isDiag ? i : 0);
                if(row >= gridSize || col >= gridSize || (grid[row][col] !== '' && grid[row][col] !== word[i])) {
                    canPlace = false; break;
                }
                positions.push({row, col});
            }
            
            if(canPlace) {
                positions.forEach((p, i) => grid[p.row][p.col] = word[i]);
                wordCoords[word] = {r1: r, c1: c, r2: positions[word.length-1].row, c2: positions[word.length-1].col};
                placed = true;
            }
        }
    });

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for(let r=0; r<gridSize; r++)
        for(let c=0; c<gridSize; c++)
            if(!grid[r][c]) grid[r][c] = chars[Math.floor(seededRandom(internalSeed++) * chars.length)];
}

function loadProgress() {
    const saved = JSON.parse(localStorage.getItem(`MEDCACA_Progress_${currentSelectedDate}`));
    if (saved) {
        foundWords = saved.foundWords || [];
        timeLeft = saved.timeLeft ?? totalTime;
        isGameFinished = saved.isFinished || false;

        foundWords.forEach(word => {
            const coords = wordCoords[word];
            if(coords) drawSelection(coords.r1, coords.c1, coords.r2, coords.c2, `found-${word}`, "var(--success-op)");
            document.querySelectorAll(".hl").forEach(s => {
                if(s.textContent.toUpperCase() === word) s.classList.add("found");
            });
        });

        if (isGameFinished) {
            const m = Math.floor((totalTime - timeLeft)/60);
            const s = (totalTime - timeLeft) % 60;
            showEndDisplay(true, `${m}:${s < 10 ? '0' : ''}${s}`);
        } else {
            startTimer();
        }
    } else {
        startTimer();
    }
}

function saveProgress(finished = false) {
    const data = { foundWords, timeLeft, isFinished: finished || isGameFinished };
    localStorage.setItem(`MEDCACA_Progress_${currentSelectedDate}`, JSON.stringify(data));
}

function renderGrid() {
    const gridElement = document.getElementById("word-grid");
    gridElement.innerHTML = "";
    for(let r = 0; r < gridSize; r++) {
        for(let c = 0; c < gridSize; c++) {
            const div = document.createElement("div");
            div.className = "cell";
            div.textContent = grid[r][c];
            div.dataset.r = r; div.dataset.c = c;
            div.onmousedown = (e) => { if(isGameFinished) return; e.preventDefault(); isSelecting = true; startCell = {r, c}; };
            div.onmouseover = () => { if(isSelecting) drawSelection(startCell.r, startCell.c, r, c, "temp-line", "var(--accent-op)"); };
            gridElement.appendChild(div);
        }
    }
}

window.addEventListener("mouseup", (e) => {
    if(!isSelecting) return;
    isSelecting = false;
    const cell = e.target.closest('.cell');
    if(cell && startCell) checkWord(startCell.r, startCell.c, parseInt(cell.dataset.r), parseInt(cell.dataset.c));
    const temp = document.getElementById("temp-line");
    if(temp) temp.remove();
});

function drawSelection(r1, c1, r2, c2, id, color) {
    const dr = r2 - r1, dc = c2 - c1;
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return;
    const svg = document.getElementById("selection-svg"), gridEl = document.getElementById("word-grid");
    const existing = document.getElementById(id);
    if(existing) existing.remove();
    const cell1 = document.querySelector(`[data-r="${r1}"][data-c="${c1}"]`), cell2 = document.querySelector(`[data-r="${r2}"][data-c="${c2}"]`);
    if(!cell1 || !cell2) return;
    const rct1 = cell1.getBoundingClientRect(), rct2 = cell2.getBoundingClientRect(), gRct = gridEl.getBoundingClientRect();
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("id", id);
    line.setAttribute("x1", rct1.left - gRct.left + rct1.width/2);
    line.setAttribute("y1", rct1.top - gRct.top + rct1.height/2);
    line.setAttribute("x2", rct2.left - gRct.left + rct2.width/2);
    line.setAttribute("y2", rct2.top - gRct.top + rct2.height/2);
    line.setAttribute("stroke", color); line.setAttribute("stroke-width", rct1.width * 0.75); line.setAttribute("stroke-linecap", "round");
    svg.appendChild(line);
}

function checkWord(r1, c1, r2, c2) {
    const dr = r2 - r1, dc = c2 - c1;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    if (steps === 0) return;
    const sR = dr/steps, sC = dc/steps;
    let wordSelected = "";
    for(let i=0; i<=steps; i++) wordSelected += grid[r1 + i*sR][c1 + i*sC];

    const currentCase = casesData[currentSelectedDate];
    const match = currentCase.words.find(w => w.toUpperCase() === wordSelected);

    if(match && !foundWords.includes(wordSelected)) {
        foundWords.push(wordSelected);
        drawSelection(r1, c1, r2, c2, `found-${wordSelected}`, "var(--success-op)");
        document.querySelectorAll(".hl").forEach(s => {
            if(s.textContent.toUpperCase() === wordSelected) s.classList.add("found");
        });
        saveProgress();
        if(foundWords.length === currentCase.words.length) endGame(true);
    }
}

function startTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        timeLeft--;
        const m = Math.floor(timeLeft/60), s = timeLeft % 60;
        const el = document.getElementById("timer");
        if(el) el.textContent = `${m}:${s < 10 ? '0' : ''}${s}`;
        if(timeLeft % 5 === 0) saveProgress();
        if(timeLeft <= 0) endGame(false);
    }, 1000);
}

function endGame(won) {
    clearInterval(timerInterval);
    isGameFinished = true;
    const spent = totalTime - timeLeft;
    const dur = `${Math.floor(spent/60)}:${(spent%60).toString().padStart(2,'0')}`;
    saveProgress(true);
    showEndDisplay(won, dur);
}

function showEndDisplay(won, duration) {
    const res = document.getElementById("result");
    res.classList.remove("hidden");
    if(won) {
        res.innerHTML = `<h2>Parabéns!🎈</h2><p>Você caçou todas as palavras em <strong>${duration}</strong>!</p>
        <button id="shareBtn" class="share-btn">COMPARTILHAR RESULTADO</button>`;
        document.getElementById("shareBtn").onclick = () => {
            const txt = `Joguei MEDcaça (${new Date(currentSelectedDate).toLocaleDateString('pt-BR')})\nCacei as palavras em ${duration}!\n#MedGrupo #MEDcaça`;
            navigator.clipboard.writeText(txt);
            alert("Resultado copiado!");
        };
    } else {
        res.innerHTML = `<h2>Que pena! 😔</h2><p>O tempo acabou. Volte amanhã.</p>`;
    }
}

document.getElementById("clearBtn").onclick = () => {
    if(confirm("Deseja reiniciar o progresso deste dia?")) {
        localStorage.removeItem(`MEDCACA_Progress_${currentSelectedDate}`);
        window.location.reload();
    }
};

window.onload = init;