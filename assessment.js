document.addEventListener('DOMContentLoaded', () => {
    // 1. 自動設定評估日期為今天
    const assessmentDateInput = document.getElementById('assessmentDate');
    const today = new Date().toISOString().split('T')[0];
    assessmentDateInput.value = today;

    // 2. 顯示/隱藏特定欄位
    const medRadios = document.getElementsByName('medication');
    const medNameInput = document.getElementById('medName');
    medRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            if (radio.value === '有服藥') {
                medNameInput.classList.add('active');
                medNameInput.focus();
            } else {
                medNameInput.classList.remove('active');
                medNameInput.value = '';
            }
        });
    });

    const decisionRadios = document.getElementsByName('decision');
    const rejectReasonDiv = document.getElementById('rejectReasonDiv');
    decisionRadios.forEach(radio => {
        radio.addEventListener('change', () => {
            if (radio.value === '結束試讀，不接案') {
                rejectReasonDiv.classList.add('active');
            } else {
                rejectReasonDiv.classList.remove('active');
                document.querySelectorAll('input[name="rejectReason"]').forEach(cb => cb.checked = false);
            }
        });
    });

    // 3. 自動計算承接人數
    const staffInput = document.getElementById('staffCount');
    const clientInput = document.getElementById('clientCount');
    const totalInput = document.getElementById('totalCount');

    const updateTotal = () => {
        const clients = parseInt(clientInput.value) || 0;
        totalInput.value = clients + 1; // 加上目前正在評估的這位
    };
    staffInput.addEventListener('input', updateTotal);
    clientInput.addEventListener('input', updateTotal);

    // 4. 儲存表單資料
    document.getElementById('saveAssessmentBtn').addEventListener('click', () => {
        const serviceTarget = document.getElementById('serviceTarget').value;
        const trialStartDate = document.getElementById('trialStartDate').value;
        
        if (!serviceTarget || !trialStartDate) {
            alert('請填寫「服務對象姓名」與「試讀開始日期」！這對後續追蹤很重要。');
            if(!serviceTarget) document.getElementById('serviceTarget').focus();
            else document.getElementById('trialStartDate').focus();
            return;
        }

        // 收集所有資料
        const record = {
            id: Date.now(),
            timestamp: new Date().toLocaleString(),
            
            // 一、基本資料
            serviceTarget: serviceTarget,
            disabilityCategory: document.getElementById('disabilityCategory').value,
            trialStartDate: trialStartDate,
            assessmentDate: document.getElementById('assessmentDate').value,
            assessmentNum: document.querySelector('input[name="assessmentNum"]:checked')?.value || '',
            medication: document.querySelector('input[name="medication"]:checked')?.value || '',
            medName: document.getElementById('medName').value,
            
            // 二、基本生活自理
            selfCare: {
                toilet: { val: document.getElementById('selfCareToilet').value, note: document.getElementById('selfCareToiletNote').value },
                teeth: { val: document.getElementById('selfCareTeeth').value, note: document.getElementById('selfCareTeethNote').value },
                eat: { val: document.getElementById('selfCareEat').value, note: document.getElementById('selfCareEatNote').value },
                clothes: { val: document.getElementById('selfCareClothes').value, note: document.getElementById('selfCareClothesNote').value },
                summary: document.querySelector('input[name="selfCareSummary"]:checked')?.value || ''
            },
            
            // 三、情緒行為評估
            behavior: {
                mood: { freq: document.getElementById('bhvMoodFreq').value, impact: document.getElementById('bhvMoodImpact').value, note: document.getElementById('bhvMoodNote').value },
                sit: { freq: document.getElementById('bhvSitFreq').value, impact: document.getElementById('bhvSitImpact').value, note: document.getElementById('bhvSitNote').value },
                talk: { freq: document.getElementById('bhvTalkFreq').value, impact: document.getElementById('bhvTalkImpact').value, note: document.getElementById('bhvTalkNote').value },
                swear: { freq: document.getElementById('bhvSwearFreq').value, impact: document.getElementById('bhvSwearImpact').value, note: document.getElementById('bhvSwearNote').value },
                disturb: { freq: document.getElementById('bhvDisturbFreq').value, impact: document.getElementById('bhvDisturbImpact').value, note: document.getElementById('bhvDisturbNote').value },
                attack: { freq: document.getElementById('bhvAttackFreq').value, impact: document.getElementById('bhvAttackImpact').value, note: document.getElementById('bhvAttackNote').value },
                selfHarm: { freq: document.getElementById('bhvSelfHarmFreq').value, impact: document.getElementById('bhvSelfHarmImpact').value, note: document.getElementById('bhvSelfHarmNote').value },
                trend: document.querySelector('input[name="trend"]:checked')?.value || '',
                redLines: Array.from(document.querySelectorAll('input[name="redLine"]:checked')).map(el => el.value)
            },
            
            // 四、家長合作度評估
            parent: {
                contact: document.getElementById('parentContact').value,
                med: document.getElementById('parentMed').value,
                know: document.getElementById('parentKnow').value,
                coop: document.getElementById('parentCoop').value,
                overall: document.querySelector('input[name="parentOverall"]:checked')?.value || ''
            },
            
            // 五、現有人力能否承接？
            staffing: {
                staffCount: document.getElementById('staffCount').value,
                clientCount: document.getElementById('clientCount').value,
                totalCount: document.getElementById('totalCount').value,
                supportNeed: document.querySelector('input[name="supportNeed"]:checked')?.value || '',
                canHandle: document.querySelector('input[name="canHandle"]:checked')?.value || ''
            },
            
            // 六、綜合評估結論
            conclusion: {
                decision: document.querySelector('input[name="decision"]:checked')?.value || '未決定',
                rejectReasons: Array.from(document.querySelectorAll('input[name="rejectReason"]:checked')).map(el => el.value),
                note: document.getElementById('assessmentNote').value,
                nextDate: document.getElementById('nextAssessmentDate').value
            },
            
            // 為了相容 dashboard 的提醒功能，保留這兩個在第一層
            decision: document.querySelector('input[name="decision"]:checked')?.value || '未決定'
        };

        let records = JSON.parse(localStorage.getItem('assessmentRecords') || '[]');
        
        // 檢查是否已經有這個人的紀錄，如果有就覆蓋最新的評估狀態 (簡化版邏輯)
        records.push(record);
        
        localStorage.setItem('assessmentRecords', JSON.stringify(records));

        // UI 儲存動畫
        const btn = document.getElementById('saveAssessmentBtn');
        const originalText = btn.textContent;
        btn.textContent = '儲存中...';
        btn.style.backgroundColor = '#1f5f5c';
        
        setTimeout(() => {
            alert('接案評估表已成功儲存！系統會根據試讀日期自動設定一個月後的提醒。');
            btn.textContent = originalText;
            btn.style.backgroundColor = '';
            document.getElementById('assessmentForm').reset();
            document.getElementById('assessmentDate').value = today;
            rejectReasonDiv.classList.remove('active');
            medNameInput.classList.remove('active');
        }, 800);
    });
});
