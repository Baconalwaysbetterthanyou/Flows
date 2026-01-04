// W3.5 Activity 9: Error Handling and Retry Logic Implementation
// Completed Version - Professional Resilience Patterns

class ErrorHandler {
    constructor() {
        this.stats = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            totalRetries: 0,
            responseTimes: []
        };

        // TODO 3: Configure Circuit Breaker State (Completed)
        this.circuitBreakerState = {
            isOpen: false,
            failureCount: 0,
            lastFailureTime: null,
            threshold: 3,
            timeout: 30000 // 30 seconds cooldown
        };

        this.currentRequest = {
            status: 'ready',
            attempt: 0,
            maxAttempts: 0,
            nextRetryTime: null
        };

        this.logEntries = [];
        this.initializeSettings();
    }

    initializeSettings() {
        this.maxRetries = 3;
        this.baseDelay = 1000;
        this.backoffType = 'exponential';
        this.requestTimeout = 5000;

        this.updateStats();
        this.updateCurrentRequest();
    }

    // --- Scenario Simulators ---
    async testNetworkTimeout() {
        this.log('Testing network timeout scenario...', 'info');
        await this.makeRequestWithRetry('timeout', 'Network Timeout Test');
    }

    async testServerError() {
        this.log('Testing server error (500) scenario...', 'info');
        await this.makeRequestWithRetry('server-error', 'Server Error Test');
    }

    async testRateLimiting() {
        this.log('Testing rate limiting (429) scenario...', 'info');
        await this.makeRequestWithRetry('rate-limit', 'Rate Limiting Test');
    }

    async testUnauthorized() {
        this.log('Testing unauthorized (401) scenario...', 'info');
        await this.makeRequestWithRetry('unauthorized', 'Unauthorized Test');
    }

    async testNotFound() {
        this.log('Testing not found (404) scenario...', 'info');
        await this.makeRequestWithRetry('not-found', 'Not Found Test');
    }

    async testBadRequest() {
        this.log('Testing bad request (400) scenario...', 'info');
        await this.makeRequestWithRetry('bad-request', 'Bad Request Test');
    }

    // TODO 1: Implement Retry Mechanism (Completed)
    async makeRequestWithRetry(errorType, requestName) {
        this.updateSettings(); // Sync from UI sliders
        this.stats.totalRequests++;

        const startTime = Date.now();
        let attempt = 0;
        let lastError = null;

        this.currentRequest = {
            status: 'loading',
            attempt: 0,
            maxAttempts: this.maxRetries + 1,
            nextRetryTime: null
        };

        while (attempt <= this.maxRetries) {
            this.currentRequest.attempt = attempt + 1;
            this.updateCurrentRequest();

            try {
                // TODO 4: Check Circuit Breaker Logic
                if (this.isCircuitBreakerOpen()) {
                    throw new Error('Circuit breaker is OPEN - Request blocked');
                }

                this.log(`Attempt ${attempt + 1}: Fetching ${requestName}...`, 'info');
                
                // Simulate the actual request
                const result = await this.simulateAPIRequest(errorType, attempt);
                
                // SUCCESS PATH
                const duration = Date.now() - startTime;
                this.stats.successfulRequests++;
                this.stats.responseTimes.push(duration);
                this.resetCircuitBreaker();
                
                this.currentRequest.status = 'success';
                this.log(`✅ ${requestName} succeeded on attempt ${attempt + 1}`, 'success');
                
                this.updateStats();
                this.updateCurrentRequest();
                return result;

            } catch (error) {
                lastError = error;
                this.handleRequestFailure(); // For Circuit Breaker

                // TODO 2: Classify Error (Retry or Give up?)
                if (!this.isRetryableError(error) || attempt === this.maxRetries) {
                    this.stats.failedRequests++;
                    this.currentRequest.status = 'error';
                    this.log(`❌ ${requestName} failed permanently: ${error.message}`, 'error');
                    this.updateStats();
                    this.updateCurrentRequest();
                    throw lastError;
                }

                // RETRY PATH
                this.stats.totalRetries++;
                const delayMs = this.calculateBackoffDelay(attempt);
                this.currentRequest.nextRetryTime = Date.now() + delayMs;
                this.log(`⚠️ ${error.message}. Retrying in ${Math.round(delayMs)}ms...`, 'warning');
                
                this.updateCurrentRequest();
                await this.delay(delayMs);
                attempt++;
            }
        }
    }

    // TODO 2: Implement Error Classification (Completed)
    isRetryableError(error) {
        const retryablePatterns = [/timeout/i, /500/i, /502/i, /503/i, /504/i, /429/i];
        const nonRetryablePatterns = [/400/i, /401/i, /403/i, /404/i];

        if (nonRetryablePatterns.some(p => p.test(error.message))) return false;
        return retryablePatterns.some(p => p.test(error.message));
    }

    // TODO 4: Implement Circuit Breaker Pattern (Completed)
    isCircuitBreakerOpen() {
        if (this.circuitBreakerState.isOpen) {
            const timeDiff = Date.now() - this.circuitBreakerState.lastFailureTime;
            if (timeDiff >= this.circuitBreakerState.timeout) {
                this.log('🟡 Circuit Breaker: Cooldown over. Testing Half-Open state...', 'info');
                this.circuitBreakerState.isOpen = false; 
                return false;
            }
            return true;
        }
        return false;
    }

    handleRequestFailure() {
        this.circuitBreakerState.failureCount++;
        this.circuitBreakerState.lastFailureTime = Date.now();

        if (this.circuitBreakerState.failureCount >= this.circuitBreakerState.threshold) {
            this.circuitBreakerState.isOpen = true;
            this.log('🚨 CIRCUIT BREAKER OPENED! Excessive failures detected.', 'error');
        }
    }

    resetCircuitBreaker() {
        this.circuitBreakerState.failureCount = 0;
        this.circuitBreakerState.isOpen = false;
    }

    // TODO 5: Implement Fallback Strategy (Completed)
    async demonstrateFallback() {
        this.log('🎯 Demonstrating Fallback Strategy...', 'info');
        try {
            // Simulate a failure that can't be fixed by retrying
            await this.makeRequestWithRetry('not-found', 'Critical Data Fetch');
        } catch (error) {
            this.log('📉 Fetch failed. Loading local fallback data...', 'warning');
            const fallbackData = { id: 0, name: "Cached User", status: "Offline Mode" };
            this.log(`✅ Recovery complete. Result: ${JSON.stringify(fallbackData)}`, 'success');
        }
    }

    // --- Core Logic & Math ---
    calculateBackoffDelay(attempt) {
        const baseDelay = this.baseDelay;
        switch (this.backoffType) {
            case 'exponential':
                return baseDelay * Math.pow(2, attempt);
            case 'linear':
                return baseDelay * (attempt + 1);
            case 'fixed':
                return baseDelay;
            default:
                return baseDelay;
        }
    }

    async simulateAPIRequest(type, attempt) {
        const latency = Math.random() * 1000 + 200;
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                switch (type) {
                    case 'timeout': reject(new Error('Request timeout (Network issue)')); break;
                    case 'server-error': reject(new Error('Internal Server Error (500)')); break;
                    case 'rate-limit': reject(new Error('Too Many Requests (429)')); break;
                    case 'unauthorized': reject(new Error('Unauthorized (401)')); break;
                    case 'not-found': reject(new Error('Not Found (404)')); break;
                    case 'bad-request': reject(new Error('Bad Request (400)')); break;
                    default: resolve({ success: true });
                }
            }, latency);
        });
    }

    // --- UI Update Methods ---
    updateStats() {
        document.getElementById('totalRequests').textContent = this.stats.totalRequests;
        document.getElementById('successfulRequests').textContent = this.stats.successfulRequests;
        document.getElementById('failedRequests').textContent = this.stats.failedRequests;
        document.getElementById('totalRetries').textContent = this.stats.totalRetries;
        
        const rate = this.stats.totalRequests > 0 
            ? ((this.stats.successfulRequests / this.stats.totalRequests) * 100).toFixed(1) 
            : 0;
        document.getElementById('successRate').textContent = `${rate}%`;
        
        const avg = this.stats.responseTimes.length > 0
            ? Math.round(this.stats.responseTimes.reduce((a,b) => a+b) / this.stats.responseTimes.length)
            : 0;
        document.getElementById('avgResponseTime').textContent = `${avg}ms`;
    }

    updateCurrentRequest() {
        document.getElementById('currentStatus').textContent = this.currentRequest.status;
        document.getElementById('currentStatus').className = `request-status ${this.currentRequest.status}`;
        document.getElementById('currentAttempt').textContent = `${this.currentRequest.attempt}/${this.currentRequest.maxAttempts}`;
        
        if (this.currentRequest.nextRetryTime && this.currentRequest.status === 'loading') {
            const remaining = Math.max(0, this.currentRequest.nextRetryTime - Date.now());
            document.getElementById('nextRetry').textContent = `${Math.round(remaining)}ms`;
        } else {
            document.getElementById('nextRetry').textContent = '-';
        }
    }

    updateSettings() {
        this.maxRetries = parseInt(document.getElementById('maxRetries').value);
        this.baseDelay = parseInt(document.getElementById('baseDelay').value);
        this.backoffType = document.getElementById('backoffType').value;
        this.requestTimeout = parseInt(document.getElementById('requestTimeout').value);
    }

    log(message, type) {
        const entry = { timestamp: new Date().toLocaleTimeString(), message, type };
        this.logEntries.push(entry);
        this.renderLog();
    }

    renderLog() {
        const container = document.getElementById('errorLog');
        container.innerHTML = this.logEntries.slice(-15).map(e => `
            <div class="log-entry ${e.type}">
                <span class="timestamp">[${e.timestamp}]</span> ${e.message}
            </div>
        `).join('');
        container.scrollTop = container.scrollHeight;
    }

    async delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
    
    // Pattern Demos
    async demonstrateRetryPattern() { this.testServerError(); }
    async demonstrateCircuitBreaker() { this.testServerError(); }
    async demonstrateTimeout() { this.testNetworkTimeout(); }
}

let errorHandler;
document.addEventListener('DOMContentLoaded', () => {
    errorHandler = new ErrorHandler();
});