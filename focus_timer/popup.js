// ============================================
// popup.js
// 팝업의 동작을 제어하는 JavaScript 파일
// ============================================

// DOM 요소들을 변수에 저장
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const workTimeInput = document.getElementById('workTime');
const breakTimeInput = document.getElementById('breakTime');
const timeDisplay = document.getElementById('timeDisplay');
const statusText = document.getElementById('statusText');
const climber = document.getElementById('climber'); // 프로그레스 바 대신 등반 캐릭터
// const climberImage = document.getElementById('climberImage'); // 캐릭터 이미지
const overlay = document.getElementById('overlay');
const notification = document.getElementById('notification');
const notificationTitle = document.getElementById('notificationTitle');
const notificationMessage = document.getElementById('notificationMessage');
const closeNotificationBtn = document.getElementById('closeNotification');

// 타이머 상태를 저장하는 변수들
let updateInterval = null; // 화면 업데이트용 인터벌

/**
 * 페이지 로드 시 초기화 함수
 * 저장된 타이머 상태를 불러와서 화면에 표시
 */
async function initialize() {
    // Chrome Storage에서 저장된 설정값 불러오기
    const data = await chrome.storage.local.get(['workTime', 'breakTime']);
    
    // 저장된 값이 있으면 입력 필드에 설정
    if (data.workTime) workTimeInput.value = data.workTime;
    if (data.breakTime) breakTimeInput.value = data.breakTime;
    
    // 현재 타이머 상태 업데이트
    updateTimerDisplay();
    
    // 주기적으로 화면 업데이트 (1초마다)
    updateInterval = setInterval(updateTimerDisplay, 1000);
}

/**
 * 타이머 시작 함수
 * Background script에 시작 메시지를 전송
 */
async function startTimer() {
    // 입력된 작업 시간과 휴식 시간 가져오기
    const workTime = parseInt(workTimeInput.value);
    const breakTime = parseInt(breakTimeInput.value);
    
    // 입력값 유효성 검사
    if (workTime < 1 || breakTime < 1) {
        alert('시간은 1분 이상이어야 합니다.');
        return;
    }
    
    // 설정값 저장
    await chrome.storage.local.set({ workTime, breakTime });
    
    // Background script에 타이머 시작 메시지 전송
    chrome.runtime.sendMessage({
        action: 'start',
        workTime: workTime,
        breakTime: breakTime
    });
}

/**
 * 타이머 정지 함수
 * Background script에 정지 메시지를 전송
 */
function stopTimer() {
    chrome.runtime.sendMessage({ action: 'stop' });
}

/**
 * 타이머 디스플레이 업데이트 함수
 * Background script에서 현재 타이머 상태를 가져와 화면에 표시
 */
async function updateTimerDisplay() {
    // Background script에서 현재 타이머 상태 가져오기
    chrome.runtime.sendMessage({ action: 'getState' }, (response) => {
        if (!response) return;
        
        const { isRunning, remainingSeconds, totalSeconds, isWorking } = response;
        
        // 버튼 활성화/비활성화 상태 설정
        startBtn.disabled = isRunning;
        stopBtn.disabled = !isRunning;
        
        if (isRunning) {
            // 타이머 실행 중일 때
            
            // 남은 시간을 분:초 형식으로 변환
            const minutes = Math.floor(remainingSeconds / 60);
            const seconds = remainingSeconds % 60;
            timeDisplay.textContent = 
                String(minutes).padStart(2, '0') + ':' + 
                String(seconds).padStart(2, '0');
            
            // 등반 진행도 계산 (남은 시간이 적을수록 더 높이 올라감)
            // 0% = 바닥, 100% = 정상
            const progress = ((totalSeconds - remainingSeconds) / totalSeconds) * 100;
            
            // 캐릭터 위치 업데이트 (bottom 속성 사용)
            // 최대 90%까지만 올라가게 (정상 깃발 공간 확보)
            const climbHeight = Math.min(progress * 0.9, 90);
            climber.style.bottom = climbHeight + '%';
            
            // 정상에 거의 도달했는지 확인 (95% 이상)
            if (progress >= 95) {
                // 정상 도달 GIF로 변경
                // climberImage.src = 'summit.gif';
            } else {
                // 등반 중 GIF 유지
                // climberImage.src = 'climbing.gif';
            }
            
            // 상태 텍스트 업데이트
            statusText.textContent = isWorking ? '💼 작업 중' : '☕ 휴식 중';
        } else {
            // 타이머 정지 상태일 때
            timeDisplay.textContent = '00:00';
            
            // 캐릭터를 바닥으로 이동
            climber.style.bottom = '0%';
            
            // 등반 중 GIF로 초기화
            // climberImage.src = 'climbing.gif';
            
            statusText.textContent = '타이머를 시작하세요';
        }
    });
}

/**
 * 알림 표시 함수
 * 타이머 완료 시 Background script에서 호출됨
 */
function showNotification(isWorking, breakTime) {
    if (isWorking) {
        // 작업 시간 완료
        notificationTitle.textContent = '🎉 작업 시간 종료!';
        notificationMessage.textContent = 
            `수고하셨습니다! 이제 ${breakTime}분간 눈을 쉬어주세요.`;
    } else {
        // 휴식 시간 완료
        notificationTitle.textContent = '✨ 휴식 시간 종료!';
        notificationMessage.textContent = 
            '휴식이 끝났습니다. 다시 집중할 준비가 되셨나요?';
    }
    
    // 오버레이와 알림 팝업 표시
    overlay.classList.add('show');
    notification.classList.add('show');
}

/**
 * 알림 닫기 함수
 */
function closeNotification() {
    overlay.classList.remove('show');
    notification.classList.remove('show');
}

// Background script로부터 메시지 수신 리스너
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'timerComplete') {
        // 타이머 완료 알림 표시
        showNotification(request.wasWorking, request.breakTime);
    }
});

// 이벤트 리스너 등록
startBtn.addEventListener('click', startTimer);
stopBtn.addEventListener('click', stopTimer);
closeNotificationBtn.addEventListener('click', closeNotification);

// 페이지 로드 시 초기화
initialize();

// 팝업이 닫힐 때 인터벌 정리
window.addEventListener('unload', () => {
    if (updateInterval) {
        clearInterval(updateInterval);
    }
});