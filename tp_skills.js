// Ash Crown: per-unit TP and active skills.
(() => {
  const TP_MAX = 5;
  const SKILLS = {
    1: [{ id: "heavy", name: "강타", cost: 2, target: "enemy", power: 1.6, range: 1, desc: "인접한 적에게 강한 피해" }],
    2: [{ id: "aimed", name: "정밀 사격", cost: 2, target: "enemy", power: 1.5, range: 3, desc: "사거리 3 이내 적에게 강한 사격" }],
    3: [{ id: "heal", name: "단일 치유", cost: 1, target: "ally", amount: 18, range: 2, desc: "아군 한 명의 HP를 18 회복" }],
    4: [{ id: "pierce", name: "관통 찌르기", cost: 2, target: "enemy", power: 1.5, range: 2, desc: "직선 사거리 2 이내의 적을 공격" }],
    5: [{ id: "shield", name: "방패 강타", cost: 1, target: "enemy", power: 1.3, range: 1, desc: "인접한 적에게 방패로 타격" }]
  };

  const allies = { 1: true, 2: true, 3: true, 4: true, 5: true };
  let selectedSkill = null;
  let baseRender = render;
  let baseStartTurn = startTurn;
  let baseCreateArmy = createArmy;
  let resolving = false;
  let skillTrayOpen = false;

  function unitSkills(u) { return SKILLS[u?.id] || []; }
  function skillValid(u, v, skill) {
    if (!u || !v || v.hp <= 0 || u.tp < skill.cost) return false;
    if (skill.target === "ally" ? u.team !== v.team : u.team === v.team) return false;
    const d = distance(u, v);
    if (d > skill.range) return false;
    if (skill.id === "heal" && v.hp >= v.maxHp) return false;
    if (skill.target === "enemy" && skill.id !== "pierce" && !canAttack(u, v)) return false;
    if (skill.id === "pierce" && (u.x !== v.x && u.y !== v.y || Math.abs(height(u)-height(v)) > 1)) return false;
    return true;
  }
  function ensureTray() {
    let tray = document.getElementById("tpSkillTray");
    if (tray) return tray;
    const actions = document.querySelector(".actions");
    if (!actions) return null;
    tray = document.createElement("div");
    tray.id = "tpSkillTray";
    tray.style.cssText = "grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px";
    const tab = document.getElementById("skillsTab");
    if (tab) tab.after(tray); else actions.appendChild(tray);
    return tray;
  }
  function paintTP() {
    const u = active();
    const info = document.getElementById("info");
    if (info && u) {
      let line = info.querySelector(".tp-meter");
      if (!line) {
        line = document.createElement("div");
        line.className = "tp-meter";
        line.style.cssText = "margin-top:8px;padding:7px 9px;border:1px solid #806d45;border-radius:4px;color:#f2d28f;font-weight:bold";
        info.appendChild(line);
      }
      line.textContent = `✦ TP ${u.tp ?? 3} / ${TP_MAX} · 차례 시작 시 +1`;
    }
    const healButton = document.getElementById("heal");
    if (healButton && u?.weapon === "staff") healButton.disabled = phase !== "player" || (u.tp ?? 0) < 1;
    const tray = ensureTray();
    if (!tray) return;
    tray.style.display = skillTrayOpen ? "grid" : "none";
    const skillTab = document.getElementById("skillsTab");
    if (skillTab) {
      skillTab.disabled = phase !== "player" || unitSkills(u).length === 0;
      skillTab.classList.toggle("active", skillTrayOpen);
      skillTab.setAttribute("aria-expanded", String(skillTrayOpen));
    }
    tray.innerHTML = "";
    for (const skill of unitSkills(u)) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${skill.name} · TP ${skill.cost}`;
      button.title = skill.desc;
      button.disabled = phase !== "player" || (u?.tp ?? 0) < skill.cost || resolving;
      button.classList.toggle("active", selectedSkill?.id === skill.id);
      button.onclick = () => {
        if (phase !== "player" || !u || u.tp < skill.cost) return;
        selectedSkill = skill;
        mode = "skill";
        target = null;
        render();
      };
      tray.appendChild(button);
    }
  }
  function skillForecast() {
    if (mode !== "skill" || !selectedSkill || phase !== "player") return;
    const u = active(), v = get(target);
    const box = document.getElementById("forecast");
    const confirm = document.getElementById("confirm");
    if (!box || !confirm) return;
    if (!v || !skillValid(u, v, selectedSkill)) {
      box.innerHTML = `<span class="gold">${selectedSkill.name}</span> · TP ${selectedSkill.cost}<br>${selectedSkill.desc}<br><span class="muted">유효한 대상을 선택하세요.</span>`;
      confirm.disabled = true;
      confirm.textContent = "대상 선택";
      return;
    }
    const healing = selectedSkill.id === "heal";
    box.innerHTML = `<span class="${healing ? "green" : "red"}">${v.name}</span><br>${selectedSkill.desc}<br>TP ${u.tp} → ${u.tp-selectedSkill.cost}${healing ? `<br>회복량 ${Math.min(selectedSkill.amount, v.maxHp-v.hp)}` : `<br>예상 피해 ${Math.floor(combatInfo(u,v).damage*selectedSkill.power)}`}`;
    confirm.disabled = false;
    confirm.textContent = `${selectedSkill.name} 확정`;
  }
  function redraw() {
    baseRender();
    paintTP();
    skillForecast();
  }
  render = redraw;

  // Each combatant restores one TP on their next personal turn, up to five.
  startTurn = function() {
    const u = active();
    if (u && u.tp !== undefined && u.tpTurnStamp !== u.time) {
      if (u.tp < TP_MAX) u.tp++;
      u.tpTurnStamp = u.time;
    }
    return baseStartTurn();
  };

  // Reinitialize TP whenever the roster is created for a new battle/map.
  createArmy = function(...args) {
    const result = baseCreateArmy(...args);
    for (const u of units) {
      u.tp = 3;
      u.tpTurnStamp = u.time;
    }
    return result;
  };
  for (const u of units) {
    if (allies[u.id]) {
      u.tp = u.tp ?? 3;
      u.tpTurnStamp = u.tpTurnStamp ?? u.time;
    }
  }

  async function executeSkill() {
    if (resolving || phase !== "player" || !selectedSkill) return;
    const u = active(), v = get(target), skill = selectedSkill;
    if (!skillValid(u, v, skill)) return;
    resolving = true;
    phase = "busy";
    u.tp -= skill.cost;
    selectedSkill = null;
    render();
    const token = epoch;
    if (skill.id === "heal") {
      const amount = Math.min(skill.amount, v.maxHp-v.hp);
      v.hp += amount;
      log(`${u.name} 단일 치유 → ${v.name} HP +${amount} (TP ${skill.cost})`);
      damageEffect(v, `+${amount}`, "#86ffad");
      render();
      await sleep(300);
    } else {
      const event = strike(u, v, skill.name, skill.power);
      render();
      await playEvent(event, token);
    }
    if (token === epoch) chooseFacing(u, false);
    resolving = false;
    render();
  }

  const confirm = document.getElementById("confirm");
  const originalConfirm = confirm.onclick;
  confirm.onclick = function(event) {
    if (mode === "skill") {
      event?.preventDefault?.();
      executeSkill();
      return;
    }
    return originalConfirm?.call(this, event);
  };

  // Intercept board targeting only while a skill is selected; normal controls are untouched.
  canvas.addEventListener("click", event => {
    if (phase !== "player" || mode !== "skill" || !selectedSkill) return;
    const pos = mouse(event);
    const v = hitUnit(pos);
    target = v?.id ?? null;
    event.stopImmediatePropagation();
    event.preventDefault();
    render();
  }, true);

  const originalSetMode = setMode;
  setMode = function(next) {
    if (next !== "skill") selectedSkill = null;
    return originalSetMode(next);
  };

  // The old direct heal command is replaced by the one-target TP heal in the Skills tab.
  const healButton = document.getElementById("heal");
  if (healButton) healButton.style.display = "none";
  const skillTab = document.getElementById("skillsTab");
  if (skillTab) skillTab.onclick = () => {
    if (phase !== "player") return;
    skillTrayOpen = !skillTrayOpen;
    selectedSkill = null;
    if (mode === "skill") mode = "move";
    target = null;
    render();
  };

  const style = document.createElement("style");
  style.textContent = ".tp-meter{letter-spacing:.3px} #skillsTab{grid-column:1/-1} #tpSkillTray{grid-column:1/-1} #tpSkillTray button{font-size:11px;padding:8px 5px} #tpSkillTray button.active{background:#765b2d;border-color:#e8bd6a}";
  document.head.appendChild(style);
  render();
})();
