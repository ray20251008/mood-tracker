document.addEventListener('DOMContentLoaded', async () => {
    await AppStorage.init();

    // === 1. API Key 管理 ===
    const apiKeyInput = document.getElementById('apiKey');
    const saveKeyBtn = document.getElementById('saveKeyBtn');
    
    // 讀取已儲存的金鑰
    const savedKey = await AppStorage.getSetting('geminiApiKey', '');
    if (savedKey) {
        apiKeyInput.value = savedKey;
    }

    saveKeyBtn.addEventListener('click', async () => {
        const key = apiKeyInput.value.trim();
        if (key) {
            await AppStorage.saveSetting('geminiApiKey', key);
            alert('API 金鑰已安全儲存！');
        } else {
            alert('請輸入有效的 API 金鑰。');
        }
    });

    // === 2. 獲取真實資料與動態選單 ===
    const records = await AppStorage.getComprehensiveRecords();
    const studentSelect = document.getElementById('studentSelect');
    
    // 從資料庫萃取不重複的學生姓名
    const uniqueStudents = [...new Set(records.map(r => r.serviceTarget).filter(Boolean))];
    uniqueStudents.forEach(student => {
        const option = document.createElement('option');
        option.value = student;
        option.textContent = student;
        studentSelect.appendChild(option);
    });

    // === 3. 繪製圖表 (支援依學生篩選) ===
    let timeChartInstance = null;
    let emotionChartInstance = null;

    const renderCharts = (selectedStudent) => {
        // 過濾資料
        const filteredRecords = selectedStudent === 'all' 
            ? records 
            : records.filter(r => r.serviceTarget === selectedStudent);

        // 統計時段 (使用時間前兩碼)
        const timeCounts = {};
        // 統計情緒
        const emotionCounts = {
            '穩定開心': 0,
            '在支持/引導下穩定': 0,
            '有點不安': 0,
            '非常不穩定': 0,
            '未填寫': 0
        };

        filteredRecords.forEach(r => {
            // 處理情緒
            if (emotionCounts.hasOwnProperty(r.emotion)) {
                emotionCounts[r.emotion]++;
            } else {
                emotionCounts['未填寫']++;
            }

            // 處理發生時段 (如果有 ABC 優先用 ABC 時間，否則用日常時段)
            let timeStr = null;
            if (r.hasAbc && r.abcData && r.abcData.abcTime) {
                timeStr = r.abcData.abcTime.substring(0, 2) + ':00';
            } else if (r.timeSlot === '上午') {
                timeStr = '上午 (09:00-12:00)';
            } else if (r.timeSlot === '下午') {
                timeStr = '下午 (13:00-16:00)';
            } else {
                timeStr = '未紀錄時間';
            }

            timeCounts[timeStr] = (timeCounts[timeStr] || 0) + 1;
        });

        // 銷毀舊圖表
        if (timeChartInstance) timeChartInstance.destroy();
        if (emotionChartInstance) emotionChartInstance.destroy();

        // 繪製發生時段圖表
        const ctxTime = document.getElementById('timeChart').getContext('2d');
        const timeLabels = Object.keys(timeCounts);
        const timeData = Object.values(timeCounts);
        
        timeChartInstance = new Chart(ctxTime, {
            type: 'bar',
            data: {
                labels: timeLabels.length > 0 ? timeLabels : ['無資料'],
                datasets: [{
                    label: '紀錄筆數',
                    data: timeLabels.length > 0 ? timeData : [0],
                    backgroundColor: '#2b7a78',
                    borderRadius: 4
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });

        // 繪製情緒佔比圓餅圖
        const ctxEmotion = document.getElementById('emotionChart').getContext('2d');
        emotionChartInstance = new Chart(ctxEmotion, {
            type: 'doughnut',
            data: {
                labels: ['穩定開心', '在支持/引導下穩定', '有點不安', '非常不穩定'],
                datasets: [{
                    data: [
                        emotionCounts['穩定開心'], 
                        emotionCounts['在支持/引導下穩定'], 
                        emotionCounts['有點不安'], 
                        emotionCounts['非常不穩定']
                    ],
                    backgroundColor: ['#3aafa9', '#def2f1', '#fecea8', '#ff847c'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, cutout: '60%' }
        });
    };

    // 初始化圖表
    renderCharts('all');

    // 切換學生時重新繪製圖表
    studentSelect.addEventListener('change', (e) => {
        renderCharts(e.target.value);
        // 清除舊的 AI 報告
        document.getElementById('aiReportContent').innerHTML = `
            <p style="color: #666; text-align: center; margin-top: 30px;">
                您已切換分析對象。請點擊「重新產生分析」取得最新報告。
            </p>
        `;
    });

    // === 4. 待辦事項提醒功能 ===
    const checkReminders = async () => {
        const assessmentRecords = await AppStorage.getAssessmentRecords();
        const reminderSection = document.getElementById('reminderSection');
        const today = new Date();
        let alertsHtml = '';

        assessmentRecords.forEach(record => {
            if (record.trialStartDate && record.decision !== '結束試讀，不接案') {
                const startDate = new Date(record.trialStartDate);
                const diffDays = Math.ceil(Math.abs(today - startDate) / (1000 * 60 * 60 * 24)); 
                
                if (diffDays >= 21) {
                    alertsHtml += `
                        <div style="background: #fff3cd; color: #856404; border-left: 5px solid #ffeeba; padding: 15px; margin-bottom: 10px; border-radius: 4px;">
                            <strong>🚨 評估提醒：</strong> 【${record.serviceTarget}】的試讀期已達 ${diffDays} 天。
                            請盡速前往填寫 <a href="assessment.html" style="color:#d39e00; font-weight:bold;">接案評估表</a>。
                        </div>
                    `;
                }
            }
        });

        if (alertsHtml !== '') {
            reminderSection.innerHTML = `<h3>📅 近期待辦清單</h3>` + alertsHtml;
            reminderSection.style.display = 'block';
        }
    };
    await checkReminders();

    // === 5. 觸發 Gemini AI 分析 ===
    const generateAiBtn = document.getElementById('generateAiBtn');
    const aiLoading = document.getElementById('aiLoading');
    const aiReportContent = document.getElementById('aiReportContent');
    const printReportBtn = document.getElementById('printReportBtn');
    const exportWordBtn = document.getElementById('exportWordBtn');

    // 列印功能
    printReportBtn.addEventListener('click', () => {
        window.print();
    });

    // 匯出 Word 功能
    exportWordBtn.addEventListener('click', () => {
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>AI 分析報告</title><style>body { font-family: '微軟正黑體', sans-serif; line-height: 1.6; } h2, h3 { color: #2b7a78; }</style></head><body>";
        const footer = "</body></html>";
        const htmlContent = document.getElementById('aiReportContent').innerHTML;
        const sourceHTML = header + htmlContent + footer;
        
        const source = 'data:application/vnd.ms-word;charset=utf-8,' + encodeURIComponent(sourceHTML);
        const fileDownload = document.createElement("a");
        document.body.appendChild(fileDownload);
        fileDownload.href = source;
        const studentName = studentSelect.value === 'all' ? '綜合' : studentSelect.value;
        const dateStr = new Date().toISOString().split('T')[0];
        fileDownload.download = `AI行為分析報告_${studentName}_${dateStr}.doc`;
        fileDownload.click();
        document.body.removeChild(fileDownload);
    });

    generateAiBtn.addEventListener('click', async () => {
        const apiKey = apiKeyInput.value.trim();
        if (!apiKey) {
            alert('請先輸入並儲存 API Key 才能使用 AI 分析功能！');
            apiKeyInput.focus();
            return;
        }

        const selectedStudent = studentSelect.value;
        const filteredRecords = selectedStudent === 'all' 
            ? records 
            : records.filter(r => r.serviceTarget === selectedStudent);

        if (filteredRecords.length === 0) {
            alert('該對象目前沒有任何紀錄，無法進行分析！');
            return;
        }

        // 整理給 AI 的資料 (簡化以節省 Token)
        const dataForAi = filteredRecords.map(r => {
            let info = `日期:${r.date}, 對象:${r.serviceTarget}, 情緒:${r.emotion}`;
            if (r.hasAbc && r.abcData) {
                const abc = r.abcData;
                info += `, [事件發生] 時間:${abc.abcTime}, 地點:${r.location}, 前事描述:${abc.antecedentDesc}, 先兆:${abc.precursorDesc}, 行為描述:${abc.behaviorDesc}, 處理結果:${abc.result}, 猜測目的:${abc.functionGain.join(',')}`;
            }
            return info;
        });

        const studentContext = selectedStudent === 'all' 
            ? '這是機構內「所有學生」的綜合紀錄。'
            : `這是針對特定學生「${selectedStudent}」個人的專屬紀錄。`;

        const prompt = `你是一位專業的身心障礙服務督導與行為分析師。${studentContext} 以下是近期的紀錄資料（共 ${filteredRecords.length} 筆）：\n\n` + 
                       dataForAi.join('\n') + 
                       `\n\n請幫我分析以上紀錄並提供一份專業總結報告。
報告必須包含以下三點標題，並使用 Markdown 格式輸出，直接針對結論說明即可，不要廢話：
1. **容易發生時段與頻率分析**
2. **容易發生衝突的情境與潛在原因 (前事分析)**
3. **建議的支持策略與下一步行動**`;

        // 顯示 Loading
        aiLoading.style.display = 'block';
        aiReportContent.style.opacity = '0.5';

        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }]
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error.message || 'API 請求失敗');
            }

            const result = await response.json();
            const textContent = result.candidates[0].content.parts[0].text;

            // 使用 marked.js 將 markdown 轉為 HTML
            aiReportContent.innerHTML = marked.parse(textContent);
            
            // 顯示列印與匯出按鈕
            printReportBtn.style.display = 'inline-block';
            exportWordBtn.style.display = 'inline-block';

        } catch (error) {
            console.error('Gemini API 錯誤:', error);
            aiReportContent.innerHTML = `<div style="color: #d9534f; padding: 15px; border: 1px solid #d9534f; border-radius: 4px; background: #fff3f3;">
                <strong>分析失敗：</strong> ${error.message}
                <br>請確認您的 API Key 是否正確，或檢查網路連線狀態。
            </div>`;
        } finally {
            aiLoading.style.display = 'none';
            aiReportContent.style.opacity = '1';
        }
    });
});
