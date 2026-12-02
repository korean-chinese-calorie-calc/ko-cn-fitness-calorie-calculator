(() => {
  "use strict";

  const STORAGE_KEY = "bilingual_fitness_calorie_calculator_v1";

  const MEAL_LABELS = {
    breakfast: "아침 / 早餐",
    lunch: "점심 / 午餐",
    dinner: "저녁 / 晚餐",
    snack: "간식 / 加餐",
  };

  const QUICK_FOODS = [
    { name: "닭가슴살 150g / 鸡胸肉 150g", calories: 165, meal: "lunch" },
    { name: "현미밥 1공기 / 糙米饭 1碗", calories: 310, meal: "lunch" },
    { name: "삶은 계란 2개 / 水煮蛋 2个", calories: 155, meal: "breakfast" },
    { name: "고구마 150g / 红薯 150g", calories: 130, meal: "snack" },
    { name: "프로틴 쉐이크 / 蛋白粉奶昔", calories: 120, meal: "snack" },
    { name: "연어 샐러드 / 三文鱼沙拉", calories: 380, meal: "dinner" },
    { name: "두부 1/2모 / 豆腐半块", calories: 140, meal: "dinner" },
    { name: "그릭 요거트 / 希腊酸奶", calories: 110, meal: "breakfast" },
  ];

  const DEFAULT_PROFILE = {
    gender: "male",
    age: 28,
    height: 175,
    weight: 72,
    activityLevel: "1.55",
    goalPreset: "-500",
    customDeficit: 500,
  };

  const state = {
    foods: [],
    lastMetrics: null,
  };

  // DOM Elements
  const calculatorForm = document.getElementById("calculatorForm");
  const ageInput = document.getElementById("age");
  const heightInput = document.getElementById("height");
  const weightInput = document.getElementById("weight");
  const activitySelect = document.getElementById("activityLevel");
  const goalPresetSelect = document.getElementById("goalPreset");
  const customGoalGroup = document.getElementById("customGoalGroup");
  const customDeficitInput = document.getElementById("customDeficit");

  const validationMessage = document.getElementById("validationMessage");
  const safetyWarning = document.getElementById("safetyWarning");

  const bmrValueEl = document.getElementById("bmrValue");
  const tdeeValueEl = document.getElementById("tdeeValue");
  const intakeValueEl = document.getElementById("intakeValue");
  const deficitCardEl = document.getElementById("deficitCard");
  const deficitTitleEl = document.getElementById("deficitTitle");
  const deficitValueEl = document.getElementById("deficitValue");
  const deficitStatusEl = document.getElementById("deficitStatus");

  const targetIntakeValueEl = document.getElementById("targetIntakeValue");
  const targetIntakeValueZhEl = document.getElementById("targetIntakeValueZh");
  const remainingPillEl = document.getElementById("remainingPill");
  const intakeProgressBarEl = document.getElementById("intakeProgressBar");
  const intakeProgressFillEl = document.getElementById("intakeProgressFill");
  const intakePercentEl = document.getElementById("intakePercent");
  const weeklyChangeValueEl = document.getElementById("weeklyChangeValue");

  const quickAddListEl = document.getElementById("quickAddList");
  const foodForm = document.getElementById("foodForm");
  const foodMealSelect = document.getElementById("foodMeal");
  const foodNameInput = document.getElementById("foodName");
  const foodCaloriesInput = document.getElementById("foodCalories");
  const foodErrorEl = document.getElementById("foodError");

  const sumBreakfastEl = document.getElementById("sumBreakfast");
  const sumLunchEl = document.getElementById("sumLunch");
  const sumDinnerEl = document.getElementById("sumDinner");
  const sumSnackEl = document.getElementById("sumSnack");

  const foodTableEl = document.getElementById("foodTable");
  const foodListBodyEl = document.getElementById("foodListBody");
  const emptyFoodStateEl = document.getElementById("emptyFoodState");

  const clearFoodsBtn = document.getElementById("clearFoodsBtn");
  const resetAllBtn = document.getElementById("resetAllBtn");

  function formatNumber(num) {
    return Math.round(num).toLocaleString("en-US");
  }

  function getSelectedGender() {
    const checked = calculatorForm.querySelector('input[name="gender"]:checked');
    return checked ? checked.value : "male";
  }

  function setSelectedGender(gender) {
    const target = calculatorForm.querySelector(`input[name="gender"][value="${gender}"]`);
    if (target) {
      target.checked = true;
    }
  }

  function toggleCustomGoalVisibility() {
    const isCustom = goalPresetSelect.value === "custom";
    customGoalGroup.hidden = !isCustom;
  }

  function readProfileFromInputs() {
    return {
      gender: getSelectedGender(),
      age: Number(ageInput.value),
      height: Number(heightInput.value),
      weight: Number(weightInput.value),
      activityLevel: Number(activitySelect.value),
      goalPreset: goalPresetSelect.value,
      customDeficit: Number(customDeficitInput.value),
    };
  }

  function validateProfile(profile) {
    if (!Number.isFinite(profile.age) || profile.age < 10 || profile.age > 100) {
      return "나이는 10~100세 사이로 입력해 주세요. / 请输入 10~100 岁之间的有效年龄。";
    }
    if (!Number.isFinite(profile.height) || profile.height < 100 || profile.height > 250) {
      return "키는 100~250 cm 사이로 입력해 주세요. / 请输入 100~250 cm 之间的有效身高。";
    }
    if (!Number.isFinite(profile.weight) || profile.weight < 25 || profile.weight > 300) {
      return "체중은 25~300 kg 사이로 입력해 주세요. / 请输入 25~300 kg 之间的有效体重。";
    }
    if (!Number.isFinite(profile.activityLevel) || profile.activityLevel <= 0) {
      return "유효한 활동 수준을 선택해 주세요. / 请选择有效的日常活动水平。";
    }
    if (
      profile.goalPreset === "custom" &&
      (!Number.isFinite(profile.customDeficit) || profile.customDeficit < -1500 || profile.customDeficit > 1500)
    ) {
      return "사용자 지정 적자/흑자는 -1500~1500 kcal 사이여야 합니다. / 自定义热量缺口/盈余需在 -1500~1500 kcal 之间。";
    }
    return null;
  }

  /**
   * Calculate BMR (Mifflin-St Jeor), TDEE, Target Intake, and Calorie Deficit.
   */
  function computeMetrics(profile, totalIntake) {
    const genderConstant = profile.gender === "male" ? 5 : -161;
    const rawBmr = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age + genderConstant;
    const bmr = Math.round(rawBmr);
    const tdee = Math.round(rawBmr * profile.activityLevel);

    // Preset options encode intake adjustment (e.g. -500 for cut, +300 for bulk).
    // Custom input encodes deficit directly (positive = deficit, negative = surplus).
    const targetDeficit =
      profile.goalPreset === "custom"
        ? Math.round(profile.customDeficit)
        : -Math.round(Number(profile.goalPreset));

    const targetIntake = Math.max(0, tdee - targetDeficit);
    const actualDeficit = tdee - totalIntake;
    const remainingCalories = targetIntake - totalIntake;

    // 7,700 kcal ≈ 1 kg body weight change.
    // Positive actualDeficit (TDEE > intake) leads to weight loss (-kg).
    const weeklyWeightChangeKg = -((actualDeficit * 7) / 7700);

    return {
      bmr,
      tdee,
      totalIntake,
      targetDeficit,
      targetIntake,
      actualDeficit,
      remainingCalories,
      weeklyWeightChangeKg,
    };
  }

  function getTotalFoodIntake() {
    return state.foods.reduce((sum, item) => sum + item.calories, 0);
  }

  function renderMetrics(metrics, profile) {
    bmrValueEl.textContent = formatNumber(metrics.bmr);
    tdeeValueEl.textContent = formatNumber(metrics.tdee);
    intakeValueEl.textContent = formatNumber(metrics.totalIntake);

    if (metrics.actualDeficit > 0) {
      deficitCardEl.classList.remove("is-surplus");
      deficitTitleEl.textContent = "실제 칼로리 적자 / 实际热量缺口";
      deficitValueEl.textContent = formatNumber(metrics.actualDeficit);
      deficitStatusEl.textContent = "소비량이 섭취량보다 많음 (감량 상태) / 消耗大于摄入 (减脂状态)";
    } else if (metrics.actualDeficit < 0) {
      deficitCardEl.classList.add("is-surplus");
      deficitTitleEl.textContent = "실제 칼로리 흑자 (초과) / 实际热量盈余 (超标)";
      deficitValueEl.textContent = formatNumber(Math.abs(metrics.actualDeficit));
      deficitStatusEl.textContent = "섭취량이 소비량보다 많음 (증량 상태) / 摄入大于消耗 (增重状态)";
    } else {
      deficitCardEl.classList.remove("is-surplus");
      deficitTitleEl.textContent = "칼로리 균형 / 热量平衡";
      deficitValueEl.textContent = "0";
      deficitStatusEl.textContent = "소비량과 섭취량이 동일함 / 消耗与摄入持平";
    }

    const formattedTarget = formatNumber(metrics.targetIntake);
    targetIntakeValueEl.textContent = formattedTarget;
    targetIntakeValueZhEl.textContent = formattedTarget;

    if (metrics.remainingCalories >= 0) {
      remainingPillEl.classList.remove("is-over");
      remainingPillEl.innerHTML = `남은 칼로리 / 剩余热量: <strong id="remainingValue">${formatNumber(metrics.remainingCalories)}</strong> kcal`;
    } else {
      remainingPillEl.classList.add("is-over");
      remainingPillEl.innerHTML = `목표 초과 / 超出目标: <strong id="remainingValue">${formatNumber(Math.abs(metrics.remainingCalories))}</strong> kcal`;
    }

    const percent = metrics.targetIntake > 0
      ? Math.round((metrics.totalIntake / metrics.targetIntake) * 100)
      : 0;
    const clampedWidth = Math.min(100, Math.max(0, percent));

    intakeProgressFillEl.style.width = `${clampedWidth}%`;
    intakeProgressFillEl.classList.toggle("is-over", metrics.totalIntake > metrics.targetIntake);
    intakeProgressBarEl.setAttribute("aria-valuenow", String(clampedWidth));
    intakePercentEl.textContent = `${percent}%`;

    const sign = metrics.weeklyWeightChangeKg > 0.005 ? "+" : "";
    weeklyChangeValueEl.textContent = `${sign}${metrics.weeklyWeightChangeKg.toFixed(2)} kg / 주 · 周`;

    // Minimum safe calorie recommendation check
    const minSafeCalories = profile.gender === "male" ? 1500 : 1200;
    if (metrics.targetIntake < minSafeCalories) {
      safetyWarning.hidden = false;
      safetyWarning.textContent =
        profile.gender === "male"
          ? "주의: 목표 섭취량이 남성 권장 최소치(1,500 kcal)보다 낮습니다. / 注意：目标摄入热量低于男性建议最低值 (1,500 kcal)。"
          : "주의: 목표 섭취량이 여성 권장 최소치(1,200 kcal)보다 낮습니다. / 注意：目标摄入热量低于女性建议最低值 (1,200 kcal)。";
    } else {
      safetyWarning.hidden = true;
      safetyWarning.textContent = "";
    }
  }

  function calculateAndRender() {
    const profile = readProfileFromInputs();
    const error = validateProfile(profile);

    if (error) {
      validationMessage.hidden = false;
      validationMessage.textContent = error;
      safetyWarning.hidden = true;
      return false;
    }

    validationMessage.hidden = true;
    validationMessage.textContent = "";

    const totalIntake = getTotalFoodIntake();
    const metrics = computeMetrics(profile, totalIntake);
    state.lastMetrics = metrics;

    renderMetrics(metrics, profile);
    saveState();
    return true;
  }

  function renderMealSummaries() {
    const totals = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      snack: 0,
    };

    for (const item of state.foods) {
      if (Object.prototype.hasOwnProperty.call(totals, item.meal)) {
        totals[item.meal] += item.calories;
      }
    }

    sumBreakfastEl.textContent = formatNumber(totals.breakfast);
    sumLunchEl.textContent = formatNumber(totals.lunch);
    sumDinnerEl.textContent = formatNumber(totals.dinner);
    sumSnackEl.textContent = formatNumber(totals.snack);
  }

  function renderFoodList() {
    foodListBodyEl.innerHTML = "";

    if (state.foods.length === 0) {
      foodTableEl.hidden = true;
      emptyFoodStateEl.hidden = false;
    } else {
      foodTableEl.hidden = false;
      emptyFoodStateEl.hidden = true;

      for (const item of state.foods) {
        const row = document.createElement("tr");

        const mealCell = document.createElement("td");
        const mealBadge = document.createElement("span");
        mealBadge.className = "meal-badge";
        mealBadge.textContent = MEAL_LABELS[item.meal] || item.meal;
        mealCell.appendChild(mealBadge);

        const nameCell = document.createElement("td");
        nameCell.textContent = item.name;

        const calCell = document.createElement("td");
        calCell.textContent = `${formatNumber(item.calories)} kcal`;

        const actionCell = document.createElement("td");
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "btn-remove";
        removeBtn.textContent = "삭제 / 删除";
        removeBtn.addEventListener("click", () => removeFood(item.id));
        actionCell.appendChild(removeBtn);

        row.appendChild(mealCell);
        row.appendChild(nameCell);
        row.appendChild(calCell);
        row.appendChild(actionCell);
        foodListBodyEl.appendChild(row);
      }
    }

    renderMealSummaries();
  }

  function addFood(meal, name, calories) {
    const trimmedName = String(name || "").trim();
    const numericCal = Math.round(Number(calories));

    if (!trimmedName) {
      foodErrorEl.hidden = false;
      foodErrorEl.textContent = "음식 이름을 입력해 주세요. / 请输入食物名称。";
      return false;
    }
    if (!Number.isFinite(numericCal) || numericCal <= 0 || numericCal > 5000) {
      foodErrorEl.hidden = false;
      foodErrorEl.textContent = "칼로리는 1~5000 kcal 사이로 입력해 주세요. / 请输入 1~5000 kcal 之间的有效热量。";
      return false;
    }

    foodErrorEl.hidden = true;
    foodErrorEl.textContent = "";

    state.foods.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      meal: MEAL_LABELS[meal] ? meal : "snack",
      name: trimmedName,
      calories: numericCal,
    });

    renderFoodList();
    calculateAndRender();
    return true;
  }

  function removeFood(id) {
    state.foods = state.foods.filter((item) => item.id !== id);
    renderFoodList();
    calculateAndRender();
  }

  function renderQuickAddButtons() {
    quickAddListEl.innerHTML = "";
    for (const preset of QUICK_FOODS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quick-chip";
      btn.textContent = `+ ${preset.name} (${preset.calories} kcal)`;
      btn.addEventListener("click", () => {
        addFood(preset.meal, preset.name, preset.calories);
      });
      quickAddListEl.appendChild(btn);
    }
  }

  function saveState() {
    try {
      const payload = {
        profile: {
          gender: getSelectedGender(),
          age: ageInput.value,
          height: heightInput.value,
          weight: weightInput.value,
          activityLevel: activitySelect.value,
          goalPreset: goalPresetSelect.value,
          customDeficit: customDeficitInput.value,
        },
        foods: state.foods,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile) {
        if (parsed.profile.gender) setSelectedGender(parsed.profile.gender);
        if (parsed.profile.age !== undefined) ageInput.value = parsed.profile.age;
        if (parsed.profile.height !== undefined) heightInput.value = parsed.profile.height;
        if (parsed.profile.weight !== undefined) weightInput.value = parsed.profile.weight;
        if (parsed.profile.activityLevel) activitySelect.value = parsed.profile.activityLevel;
        if (parsed.profile.goalPreset) goalPresetSelect.value = parsed.profile.goalPreset;
        if (parsed.profile.customDeficit !== undefined) customDeficitInput.value = parsed.profile.customDeficit;
      }
      if (parsed && Array.isArray(parsed.foods)) {
        state.foods = parsed.foods.filter(
          (f) => f && typeof f.name === "string" && Number.isFinite(Number(f.calories)) && Number(f.calories) > 0
        );
      }
    } catch {
      // Ignore corrupted stored state
    }
  }

  function resetAll() {
    setSelectedGender(DEFAULT_PROFILE.gender);
    ageInput.value = DEFAULT_PROFILE.age;
    heightInput.value = DEFAULT_PROFILE.height;
    weightInput.value = DEFAULT_PROFILE.weight;
    activitySelect.value = DEFAULT_PROFILE.activityLevel;
    goalPresetSelect.value = DEFAULT_PROFILE.goalPreset;
    customDeficitInput.value = DEFAULT_PROFILE.customDeficit;

    state.foods = [];
    foodErrorEl.hidden = true;
    foodErrorEl.textContent = "";

    toggleCustomGoalVisibility();
    renderFoodList();
    calculateAndRender();
  }

  // Event Listeners
  calculatorForm.addEventListener("submit", (event) => {
    event.preventDefault();
    calculateAndRender();
  });

  goalPresetSelect.addEventListener("change", () => {
    toggleCustomGoalVisibility();
    calculateAndRender();
  });

  calculatorForm.addEventListener("change", () => {
    toggleCustomGoalVisibility();
    calculateAndRender();
  });

  foodForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const ok = addFood(foodMealSelect.value, foodNameInput.value, foodCaloriesInput.value);
    if (ok) {
      foodNameInput.value = "";
      foodCaloriesInput.value = "";
      foodNameInput.focus();
    }
  });

  clearFoodsBtn.addEventListener("click", () => {
    state.foods = [];
    foodErrorEl.hidden = true;
    foodErrorEl.textContent = "";
    renderFoodList();
    calculateAndRender();
  });

  resetAllBtn.addEventListener("click", resetAll);

  // Initialize
  loadState();
  toggleCustomGoalVisibility();
  renderQuickAddButtons();
  renderFoodList();
  calculateAndRender();
})();
