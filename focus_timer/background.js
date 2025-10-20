// ============================================
// background.js
// 백그라운드에서 실행되는 Service Worker
// 타이머의 실제 로직을 담당하고 알림을 생성
// ============================================

// 타이머 상태를 저장하는 전역 변수
let timerState = {
    isRunning: false,           // 타이머 실행 여부
    remainingSeconds: 0,        // 남은 시간 (초)
    totalSeconds: 0,            // 전체 시간 (초)
    isWorking: true,            // 작업 시간 여부 (true: 작업, false: 휴식)
    workTime: 50,               // 작업 시간 (분)
    breakTime: 10,              // 휴식 시간 (분)
    intervalId: null            // setInterval ID
};

/**
 * 타이머 시작 함수
 * @param {number} workTime - 작업 시간 (분)
 * @param {number} breakTime - 휴식 시간 (분)
 */
function startTimer(workTime, breakTime) {
    // 이미 실행 중이면 중복 시작 방지
    if (timerState.isRunning) return;
    
    // 타이머 상태 초기화
    timerState.workTime = workTime;
    timerState.breakTime = breakTime;
    timerState.isWorking = true;
    timerState.totalSeconds = workTime * 60;
    timerState.remainingSeconds = timerState.totalSeconds;
    timerState.isRunning = true;
    
    // 1초마다 타이머 업데이트
    timerState.intervalId = setInterval(updateTimer, 1000);
    
    // 타이머 상태 저장
    saveTimerState();
}

/**
 * 타이머 정지 함수
 */
function stopTimer() {
    // 인터벌 클리어
    if (timerState.intervalId) {
        clearInterval(timerState.intervalId);
        timerState.intervalId = null;
    }
    
    // 타이머 상태 초기화
    timerState.isRunning = false;
    timerState.remainingSeconds = 0;
    timerState.totalSeconds = 0;
    
    // 타이머 상태 저장
    saveTimerState();
}

/**
 * 타이머 업데이트 함수
 * 매 초마다 호출되어 남은 시간을 감소시킴
 */
function updateTimer() {
    // 남은 시간 감소
    timerState.remainingSeconds--;
    
    // 타이머 상태 저장
    saveTimerState();
    
    // 시간이 다 되었을 때
    if (timerState.remainingSeconds <= 0) {
        // 현재 모드 저장 (알림용)
        const wasWorking = timerState.isWorking;
        
        // 타이머 정지
        stopTimer();
        
        // 알림 표시
        showNotification(wasWorking);
        
        // 팝업에 완료 메시지 전송
        chrome.runtime.sendMessage({
            action: 'timerComplete',
            wasWorking: wasWorking,
            breakTime: timerState.breakTime
        });
    }
}

/**
 * 브라우저 알림 표시 함수
 * @param {boolean} wasWorking - 작업 시간이었는지 여부
 */
function showNotification(wasWorking) {
    // 알림 옵션 설정
    const notificationOptions = {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: wasWorking ? '🎉 작업 시간 종료!' : '✨ 휴식 시간 종료!',
        message: wasWorking 
            ? `수고하셨습니다! 이제 ${timerState.breakTime}분간 눈을 쉬어주세요.`
            : '휴식이 끝났습니다. 다시 집중할 준비가 되셨나요?',
        priority: 2
    };
    
    // 크롬 알림 생성
    chrome.notifications.create('timer-complete', notificationOptions);
}

/**
 * 타이머 상태를 Chrome Storage에 저장
 */
async function saveTimerState() {
    await chrome.storage.local.set({ timerState });
}

/**
 * Chrome Storage에서 타이머 상태 불러오기
 */
async function loadTimerState() {
    const data = await chrome.storage.local.get(['timerState']);
    if (data.timerState) {
        // 저장된 상태 복원
        Object.assign(timerState, data.timerState);
        
        // 실행 중이었다면 타이머 재시작
        if (timerState.isRunning && !timerState.intervalId) {
            timerState.intervalId = setInterval(updateTimer, 1000);
        }
    }
}

/**
 * 메시지 리스너
 * 팝업으로부터 메시지를 받아 처리
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'start':
            // 타이머 시작
            startTimer(request.workTime, request.breakTime);
            sendResponse({ success: true });
            break;
            
        case 'stop':
            // 타이머 정지
            stopTimer();
            sendResponse({ success: true });
            break;
            
        case 'getState':
            // 현재 타이머 상태 반환
            sendResponse(timerState);
            break;
    }
    
    return true; // 비동기 응답을 위해 true 반환
});

// Service Worker 시작 시 저장된 상태 불러오기
loadTimerState();