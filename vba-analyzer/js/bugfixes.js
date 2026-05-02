/* ==========================================================================
   SA ENTERPRISE - BUG FIXES & IMPROVEMENTS (js/bugfixes.js)
   ========================================================================== */

/**
 * ملف إصلاح الأخطاء والمشاكل المكتشفة في المشروع
 * تاريخ الإنشاء: April 30, 2026
 */

// ============================================================================
// 1. FIX: Web Worker Queue System
// ============================================================================

class WorkerQueue {
    constructor() {
        this.queue = [];
        this.isProcessing = false;
        this.worker = null;
    }

    initialize() {
        this.worker = new Worker('js/worker.js');
        this.worker.onmessage = (e) => this.handleWorkerComplete(e);
        this.worker.onerror = (e) => this.handleWorkerError(e);
    }

    enqueue(data) {
        this.queue.push(data);
        if (!this.isProcessing) {
            this.processNext();
        }
    }

    processNext() {
        if (this.queue.length === 0) {
            this.isProcessing = false;
            return;
        }

        this.isProcessing = true;
        const data = this.queue.shift();
        this.worker.postMessage(data);
    }

    handleWorkerComplete(event) {
        // معالجة النتيجة
        const result = event.data;
        this.onComplete?.(result);

        // معالجة العنصر التالي
        this.processNext();
    }

    handleWorkerError(error) {
        console.error('❌ Worker Error:', error);
        this.onError?.(error);
        this.processNext();
    }

    setCallbacks(onComplete, onError) {
        this.onComplete = onComplete;
        this.onError = onError;
    }

    terminate() {
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }
        this.queue = [];
        this.isProcessing = false;
    }
}

const workerQueue = new WorkerQueue();
workerQueue.initialize();

// ============================================================================
// 2. FIX: Comprehensive Error Handler
// ============================================================================

class ErrorHandler {
    constructor() {
        this.errors = [];
        this.setupGlobalHandlers();
    }

    setupGlobalHandlers() {
        // Handle uncaught errors
        window.addEventListener('error', (event) => {
            this.logError({
                type: 'uncaught',
                message: event.message,
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno,
                error: event.error
            });
        });

        // Handle unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.logError({
                type: 'unhandled-rejection',
                reason: event.reason,
                promise: event.promise
            });
        });
    }

    logError(errorInfo) {
        const timestamp = new Date().toISOString();
        const logEntry = {
            timestamp,
            ...errorInfo
        };

        this.errors.push(logEntry);
        console.error(`🔴 Error [${timestamp}]:`, errorInfo);

        // حفظ الأخطاء في localStorage للتحليل اللاحق
        try {
            const existingErrors = JSON.parse(localStorage.getItem('app_errors') || '[]');
            existingErrors.push(logEntry);
            // احتفظ بآخر 50 خطأ فقط
            if (existingErrors.length > 50) {
                existingErrors.shift();
            }
            localStorage.setItem('app_errors', JSON.stringify(existingErrors));
        } catch (e) {
            console.error('Failed to log error:', e);
        }

        // إرسال إلى خادم (اختياري)
        this.sendErrorToServer(logEntry);
    }

    async sendErrorToServer(errorInfo) {
        try {
            // هذا مثال - تعديل الـ endpoint حسب احتياجاتك
            // await fetch('/api/errors', {
            //     method: 'POST',
            //     headers: { 'Content-Type': 'application/json' },
            //     body: JSON.stringify(errorInfo)
            // });
        } catch (e) {
            console.error('Failed to send error to server:', e);
        }
    }

    getErrors() {
        return this.errors;
    }

    clearErrors() {
        this.errors = [];
        localStorage.removeItem('app_errors');
    }

    tryExecute(fn, fallback = null) {
        try {
            return fn();
        } catch (error) {
            this.logError({
                type: 'execution',
                function: fn.name,
                error: error.message
            });
            return fallback;
        }
    }

    async tryExecuteAsync(fn, fallback = null) {
        try {
            return await fn();
        } catch (error) {
            this.logError({
                type: 'async-execution',
                function: fn.name,
                error: error.message
            });
            return fallback;
        }
    }
}

const errorHandler = new ErrorHandler();

// ============================================================================
// 3. FIX: Input Sanitization & XSS Prevention
// ============================================================================

class InputSanitizer {
    constructor() {
        // قائمة الوسوم المسموحة
        this.allowedTags = ['b', 'i', 'u', 'em', 'strong', 'code', 'pre', 'br'];
        
        // قائمة الـ attributes المسموحة
        this.allowedAttributes = ['class', 'id', 'data-*'];
    }

    sanitizeHTML(input) {
        if (!input) return '';

        const div = document.createElement('div');
        div.textContent = input;
        
        return div.innerHTML;
    }

    sanitizeJSON(input) {
        try {
            // تحويل نص إلى JSON ثم العودة - للتأكد من صحة الصيغة
            const parsed = JSON.parse(input);
            return JSON.stringify(parsed);
        } catch (e) {
            console.error('Invalid JSON input:', e);
            return '{}';
        }
    }

    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    validateURL(url) {
        try {
            new URL(url);
            return true;
        } catch (e) {
            return false;
        }
    }

    validateFileType(file, allowedTypes = []) {
        if (allowedTypes.length === 0) {
            allowedTypes = ['.json', '.txt', '.bas', '.cls', '.frm', '.xlsx', '.xls'];
        }

        const fileName = file.name.toLowerCase();
        return allowedTypes.some(type => fileName.endsWith(type));
    }

    validateFileSize(file, maxSizeMB = 50) {
        const maxBytes = maxSizeMB * 1024 * 1024;
        return file.size <= maxBytes;
    }

    validateInput(input, type = 'text', options = {}) {
        const sanitized = this.sanitizeHTML(input);

        switch (type) {
            case 'email':
                return {
                    valid: this.validateEmail(input),
                    value: sanitized
                };
            case 'url':
                return {
                    valid: this.validateURL(input),
                    value: sanitized
                };
            case 'json':
                return {
                    valid: true,
                    value: this.sanitizeJSON(input)
                };
            default:
                return {
                    valid: true,
                    value: sanitized
                };
        }
    }
}

const inputSanitizer = new InputSanitizer();

// ============================================================================
// 4. FIX: Performance Optimization for Large Files
// ============================================================================

class PerformanceOptimizer {
    constructor(chunkSize = 1000) {
        this.chunkSize = chunkSize;
    }

    async processInChunks(data, processor) {
        const results = [];
        const totalChunks = Math.ceil(data.length / this.chunkSize);

        for (let i = 0; i < totalChunks; i++) {
            const start = i * this.chunkSize;
            const end = Math.min(start + this.chunkSize, data.length);
            const chunk = data.slice(start, end);

            // معالجة الـ chunk
            const chunkResult = await processor(chunk, i, totalChunks);
            results.push(...chunkResult);

            // السماح بعمليات أخرى على الـ UI thread
            await new Promise(resolve => setTimeout(resolve, 0));

            // إبلاغ عن التقدم
            const progress = ((i + 1) / totalChunks) * 100;
            this.onProgress?.(progress);
        }

        return results;
    }

    async debounce(fn, delay = 300) {
        return new Promise((resolve) => {
            let timeoutId;
            const debounced = (...args) => {
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => {
                    resolve(fn(...args));
                }, delay);
            };
            return debounced;
        });
    }

    // تخزين مؤقت للعمليات الثقيلة
    createCache(maxSize = 100) {
        const cache = new Map();
        
        return {
            get: (key) => cache.get(key),
            set: (key, value) => {
                if (cache.size >= maxSize) {
                    const firstKey = cache.keys().next().value;
                    cache.delete(firstKey);
                }
                cache.set(key, value);
            },
            clear: () => cache.clear(),
            size: () => cache.size
        };
    }

    // تحسين استهلاك الذاكرة
    enableGarbageCollection() {
        if (window.gc) {
            window.gc();
        }
    }

    // قياس الأداء
    measurePerformance(name, fn) {
        const start = performance.now();
        const result = fn();
        const end = performance.now();
        
        console.log(`⏱️ ${name}: ${(end - start).toFixed(2)}ms`);
        
        return result;
    }

    // تحسين التصيير
    debounceRender(renderFn, delay = 100) {
        let timeoutId;
        return function debounced(...args) {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                requestAnimationFrame(() => {
                    renderFn(...args);
                });
            }, delay);
        };
    }
}

const perfOptimizer = new PerformanceOptimizer();

// ============================================================================
// 5. FIX: Caching System for Analyzed Data
// ============================================================================

class CacheManager {
    constructor() {
        this.memoryCache = new Map();
        this.indexedDBName = 'VBAAnalyzer_Cache';
        this.storeName = 'analyzed_files';
    }

    async initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.indexedDBName, 1);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName, { keyPath: 'hash' });
                }
            };
        });
    }

    async calculateHash(file) {
        const buffer = await file.arrayBuffer();
        const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    async getCached(file) {
        const hash = await this.calculateHash(file);

        // التحقق من الذاكرة المؤقتة أولاً
        if (this.memoryCache.has(hash)) {
            console.log('✅ Cache hit (memory)');
            return this.memoryCache.get(hash);
        }

        // التحقق من IndexedDB
        try {
            const db = await this.initDB();
            const transaction = db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.get(hash);

            return new Promise((resolve) => {
                request.onsuccess = () => {
                    if (request.result) {
                        console.log('✅ Cache hit (IndexedDB)');
                        // انسخ إلى الذاكرة المؤقتة
                        this.memoryCache.set(hash, request.result);
                        resolve(request.result);
                    } else {
                        resolve(null);
                    }
                };
            });
        } catch (e) {
            console.error('Cache retrieval error:', e);
            return null;
        }
    }

    async setCached(file, data) {
        const hash = await this.calculateHash(file);
        const cacheEntry = {
            hash,
            data,
            timestamp: Date.now()
        };

        // حفظ في الذاكرة المؤقتة
        this.memoryCache.set(hash, cacheEntry);

        // حفظ في IndexedDB
        try {
            const db = await this.initDB();
            const transaction = db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            store.put(cacheEntry);
        } catch (e) {
            console.error('Cache storage error:', e);
        }
    }

    async clearCache() {
        this.memoryCache.clear();

        try {
            const db = await this.initDB();
            const transaction = db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            store.clear();
        } catch (e) {
            console.error('Cache clear error:', e);
        }
    }
}

const cacheManager = new CacheManager();

// ============================================================================
// 6. INITIALIZATION
// ============================================================================

function initializeBugFixes() {
    console.log('🔧 Initializing Bug Fixes and Improvements...');

    // Initialize Worker Queue
    window.workerQueue = workerQueue;

    // Initialize Error Handler
    window.errorHandler = errorHandler;

    // Initialize Input Sanitizer
    window.inputSanitizer = inputSanitizer;

    // Initialize Performance Optimizer
    window.perfOptimizer = perfOptimizer;

    // Initialize Cache Manager
    window.cacheManager = cacheManager;

    console.log('✅ All Bug Fixes Initialized Successfully');
}

// تشغيل التهيئة عند تحميل الصفحة
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeBugFixes);
} else {
    initializeBugFixes();
}

// ============================================================================
// 7. EXPORT FOR EXTERNAL USE
// ============================================================================

export {
    WorkerQueue,
    ErrorHandler,
    InputSanitizer,
    PerformanceOptimizer,
    CacheManager
};
