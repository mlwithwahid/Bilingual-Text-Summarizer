class MultilingualSummarizer {
    constructor() {
        this.initializeElements();
        this.initializeData();
        this.bindEvents();
        this.loadPreferences();
        this.updateUI();
    }

    initializeElements() {
        // Input elements
        this.inputText = document.getElementById('inputText');
        this.charCount = document.getElementById('charCount');
        this.detectedLanguage = document.getElementById('detectedLanguage');
        this.sourceLanguage = document.getElementById('sourceLanguage');
        
        // Configuration elements - REMOVED targetLanguage
        
        // Action elements
        this.summarizeBtn = document.getElementById('summarizeBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.loadingSpinner = document.getElementById('loadingSpinner');
        
        // Output elements
        this.outputText = document.getElementById('outputText');
        this.summaryCharCount = document.getElementById('summaryCharCount');
        this.qualityIndicator = document.getElementById('qualityIndicator');
        this.qualityBadge = document.getElementById('qualityBadge');
        this.copyBtn = document.getElementById('copyBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        
        // Modal and notification elements
        this.notification = document.getElementById('notification');
        this.notificationMessage = document.getElementById('notificationMessage');
        this.closeNotification = document.getElementById('closeNotification');
        this.errorModal = document.getElementById('errorModal');
        this.errorMessage = document.getElementById('errorMessage');
        this.closeModal = document.getElementById('closeModal');
        this.retryBtn = document.getElementById('retryBtn');
        this.cancelBtn = document.getElementById('cancelBtn');
    }

    initializeData() {
        this.languages = {
            'en': { name: 'English', native: 'English' },
            'hi': { name: 'Hindi', native: 'हिंदी' }
        };
        
        this.sampleTexts = {
            'en': "Artificial intelligence has revolutionized numerous industries by automating complex tasks and providing insights from large datasets. Machine learning algorithms can now analyze patterns in data that would be impossible for humans to detect manually. This technology is being applied in healthcare for disease diagnosis, in finance for fraud detection, and in transportation for autonomous vehicles. The rapid advancement in AI capabilities has also raised important questions about ethics, privacy, and the future of employment as more jobs become automated.",
            'hi': "कृत्रिम बुद्धिमत्ता ने जटिल कार्यों को स्वचालित करके और बड़े डेटासेट से अंतर्दृष्टि प्रदान करके कई उद्योगों में क्रांति ला दी है। मशीन लर्निंग एल्गोरिदम अब डेटा में ऐसे पैटर्न का विश्लेषण कर सकते हैं जिन्हें मनुष्यों के लिए मैन्युअल रूप से पहचानना असंभव होगा।"
        };
        
        this.state = {
            isLoading: false,
            lastApiCall: null,
            retryCount: 0,
            maxRetries: 3
        };
    }

    bindEvents() {
        // Input events
        this.inputText.addEventListener('input', () => this.handleInputChange());
        this.sourceLanguage.addEventListener('change', () => this.savePreferences());
        
        // Action events
        this.summarizeBtn.addEventListener('click', () => this.handleSummarize());
        this.clearBtn.addEventListener('click', () => this.handleClear());
        this.copyBtn.addEventListener('click', () => this.handleCopy());
        this.downloadBtn.addEventListener('click', () => this.handleDownload());
        
        // Modal and notification events
        this.closeNotification.addEventListener('click', () => this.hideNotification());
        this.closeModal.addEventListener('click', () => this.hideErrorModal());
        this.retryBtn.addEventListener('click', () => this.handleRetry());
        this.cancelBtn.addEventListener('click', () => this.hideErrorModal());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                if (!this.summarizeBtn.disabled && !this.state.isLoading) {
                    this.handleSummarize();
                }
            }
        });
        
        // Auto-hide notifications
        this.notification.addEventListener('transitionend', () => {
            if (this.notification.classList.contains('hidden')) {
                return;
            }
            setTimeout(() => {
                this.hideNotification();
            }, 4000);
        });
    }

    handleInputChange() {
        const text = this.inputText.value;
        const length = text.length;
        
        // Update character count
        this.charCount.textContent = length.toLocaleString();
        
        // Detect language
        this.detectLanguage(text);
        
        // Update UI state
        this.updateUI();
    }

    detectLanguage(text) {
        if (text.length < 10) {
            this.detectedLanguage.textContent = 'Unknown';
            return;
        }
        
        // Simple language detection based on character patterns
        let detectedLang = 'en'; // Default to English
        
        // Hindi detection (Devanagari script)
        if (/[\u0900-\u097F]/.test(text)) {
            detectedLang = 'hi';
        }
        
        const langInfo = this.languages[detectedLang];
        this.detectedLanguage.textContent = langInfo ? langInfo.name : 'English';
    }

    updateUI() {
        const hasText = this.inputText.value.trim().length >= 50;
        const hasOutput = this.outputText.value.trim().length > 0;
        
        // Update button states
        this.summarizeBtn.disabled = !hasText || this.state.isLoading;
        this.copyBtn.disabled = !hasOutput;
        this.downloadBtn.disabled = !hasOutput;
        
        // Update loading state
        if (this.state.isLoading) {
            this.loadingSpinner.classList.remove('hidden');
            this.summarizeBtn.querySelector('.btn-text').textContent = 'Processing...';
        } else {
            this.loadingSpinner.classList.add('hidden');
            this.summarizeBtn.querySelector('.btn-text').textContent = 'Summarize';
        }
        
        // Update output character count
        this.summaryCharCount.textContent = this.outputText.value.length.toLocaleString();
    }

    async handleSummarize() {
        const text = this.inputText.value.trim();
        
        if (text.length < 50) {
            this.showNotification('Please enter at least 50 characters of text.', 'error');
            return;
        }
        
        this.state.isLoading = true;
        this.state.retryCount = 0;
        this.updateUI();
        
        try {
            // FIXED: Use sourceLanguage for both source and target
            const summary = await this.callSummarizationAPI({
                text: text,
                sourceLanguage: this.sourceLanguage.value,
                targetLanguage: this.sourceLanguage.value  // Same as source!
            });
            
            this.outputText.value = summary.text;
            this.showQualityIndicator(summary.quality);
            this.showNotification('Summary generated successfully!', 'success');
            
        } catch (error) {
            console.error('Summarization error:', error);
            this.handleError(error);
        } finally {
            this.state.isLoading = false;
            this.updateUI();
        }
    }

    async callSummarizationAPI(params) {
        const API_ENDPOINT = 'http://localhost:5000/api/summarize';
        
        try {
            const response = await fetch(API_ENDPOINT, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text: params.text,
                    source_lang: params.sourceLanguage,
                    target_lang: params.targetLanguage
                })
            });
            
            if (!response.ok) {
                throw new Error(`API Error: ${response.status} ${response.statusText}`);
            }
            
            const result = await response.json();
            
            // Backend returns {success: true, summary: "...", ...}
            if (result.success && result.summary) {
                return {
                    text: result.summary,
                    quality: "Good",
                    processingTime: 1500
                };
            } else {
                throw new Error(result.error || 'Unknown error');
            }
            
        } catch (error) {
            console.error('API call failed:', error);
            throw error;
        }
    }

    handleError(error) {
        this.state.retryCount++;
        
        if (this.state.retryCount < this.state.maxRetries) {
            this.showErrorModal(
                `${error.message} Would you like to retry?`,
                true
            );
        } else {
            this.showNotification(
                'Failed to generate summary after multiple attempts. Please try again later.',
                'error'
            );
        }
    }

    async handleRetry() {
        this.hideErrorModal();
        await new Promise(resolve => setTimeout(resolve, 500));
        this.handleSummarize();
    }

    handleClear() {
        this.inputText.value = '';
        this.outputText.value = '';
        this.charCount.textContent = '0';
        this.summaryCharCount.textContent = '0';
        this.detectedLanguage.textContent = 'Unknown';
        this.hideQualityIndicator();
        this.updateUI();
        this.inputText.focus();
        this.showNotification('All content cleared.', 'success');
    }

    async handleCopy() {
        const text = this.outputText.value;
        
        if (!text) {
            this.showNotification('No content to copy.', 'error');
            return;
        }
        
        try {
            await navigator.clipboard.writeText(text);
            this.showNotification('Summary copied to clipboard!', 'success');
        } catch (error) {
            // Fallback for older browsers
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            this.showNotification('Summary copied to clipboard!', 'success');
        }
    }

    handleDownload() {
        const text = this.outputText.value;
        
        if (!text) {
            this.showNotification('No content to download.', 'error');
            return;
        }
        
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `summary-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        this.showNotification('Summary downloaded successfully!', 'success');
    }

    showQualityIndicator(quality) {
        this.qualityBadge.textContent = quality;
        this.qualityIndicator.classList.remove('hidden');
    }

    hideQualityIndicator() {
        this.qualityIndicator.classList.add('hidden');
    }

    showNotification(message, type = 'success') {
        this.notificationMessage.textContent = message;
        this.notification.className = `notification ${type}`;
        this.notification.classList.remove('hidden');
    }

    hideNotification() {
        this.notification.classList.add('hidden');
    }

    showErrorModal(message, showRetry = false) {
        this.errorMessage.textContent = message;
        this.retryBtn.style.display = showRetry ? 'inline-flex' : 'none';
        this.errorModal.classList.remove('hidden');
    }

    hideErrorModal() {
        this.errorModal.classList.add('hidden');
    }

    loadPreferences() {
        // Default preferences
        const preferences = {
            sourceLanguage: 'en'
        };
        
        this.sourceLanguage.value = preferences.sourceLanguage;
    }

    savePreferences() {
        // FIXED: Removed targetLanguage reference
        const preferences = {
            sourceLanguage: this.sourceLanguage.value
        };
        
        console.log('Preferences saved:', preferences);
    }

    loadSampleText(language = 'en') {
        const sampleText = this.sampleTexts[language];
        if (sampleText) {
            this.inputText.value = sampleText;
            this.handleInputChange();
        }
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.summarizer = new MultilingualSummarizer();
    console.log('Multilingual Text Summarizer initialized successfully!');
    console.log('Press Ctrl+Enter to summarize, or use the Summarize button.');
});
