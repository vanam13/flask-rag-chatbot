document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const uploadStatus = document.getElementById('upload-status');
    const docItemsList = document.getElementById('doc-items');
    
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const chatHistory = document.getElementById('chat-history');
    const sendButton = document.getElementById('send-button');

    let isProcessing = false;

    // --- File Upload Logic ---
    
    // Click to upload
    dropZone.addEventListener('click', () => fileInput.click());

    // Drag and drop events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    // Handle dropped files
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    // Handle selected files
    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        if (files.length === 0) return;
        const file = files[0]; // Process one file at a time for simplicity
        
        if (file.type !== 'application/pdf' && file.type !== 'text/plain') {
            showStatus('Invalid file type. Only PDF and TXT are allowed.', 'error');
            return;
        }

        uploadFile(file);
    }

    async function uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        showStatus(`Uploading and processing ${file.name}...`, 'loading');
        
        try {
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (response.ok) {
                showStatus(result.message, 'success');
                addDocumentToList(result.filename);
                
                // Optional: Have AI acknowledge the new document
                setTimeout(() => {
                    addMessageToChat(`I've processed "${result.filename}" into ${result.chunks} chunks. What would you like to know about it?`, 'ai');
                }, 1000);
            } else {
                showStatus(result.error || 'Failed to upload.', 'error');
            }
        } catch (error) {
            console.error('Upload Error:', error);
            showStatus('Network error occurred during upload.', 'error');
        }
    }

    function showStatus(message, type) {
        uploadStatus.textContent = message;
        uploadStatus.className = 'status-message'; // reset
        uploadStatus.classList.add(`status-${type}`);
        uploadStatus.style.display = 'flex';
        
        // Hide success or error messages after 5 seconds
        if (type !== 'loading') {
            setTimeout(() => {
                uploadStatus.style.display = 'none';
            }, 5000);
        }
    }

    function addDocumentToList(filename) {
        // Remove empty state if it exists
        const emptyState = docItemsList.querySelector('.empty-state');
        if (emptyState) emptyState.remove();

        const li = document.createElement('li');
        const iconClass = filename.endsWith('.pdf') ? 'ph-file-pdf' : 'ph-file-text';
        li.innerHTML = `<i class="ph ${iconClass} doc-icon"></i> <span>${filename}</span>`;
        docItemsList.appendChild(li);
    }

    // --- Chat Logic ---

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (isProcessing) return;
        
        const query = chatInput.value.trim();
        if (!query) return;

        // 1. Add user message to UI
        addMessageToChat(query, 'user');
        chatInput.value = '';
        
        // 2. Show typing indicator
        const typingIndicator = addTypingIndicator();
        isProcessing = true;
        sendButton.disabled = true;

        // 3. Send to backend
        try {
            const response = await fetch('/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ query: query })
            });

            const result = await response.json();
            
            // Remove typing indicator
            typingIndicator.remove();

            if (response.ok) {
                addMessageToChat(result.answer, 'ai');
            } else {
                addMessageToChat(`Error: ${result.error}`, 'ai');
            }
        } catch (error) {
            console.error('Chat Error:', error);
            typingIndicator.remove();
            addMessageToChat("Sorry, I couldn't reach the server. Please try again.", 'ai');
        } finally {
            isProcessing = false;
            sendButton.disabled = false;
            chatInput.focus();
        }
    });

    function addMessageToChat(content, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        // Use marked.js to render Markdown for AI messages
        if (sender === 'ai') {
            contentDiv.innerHTML = marked.parse(content);
        } else {
            contentDiv.textContent = content; // User text as plain text
        }

        messageDiv.appendChild(contentDiv);
        chatHistory.appendChild(messageDiv);
        scrollToBottom();
    }

    function addTypingIndicator() {
        const indicatorDiv = document.createElement('div');
        indicatorDiv.className = 'message typing-indicator ai-message';
        indicatorDiv.style.display = 'flex';
        
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('div');
            dot.className = 'typing-dot';
            indicatorDiv.appendChild(dot);
        }
        
        chatHistory.appendChild(indicatorDiv);
        scrollToBottom();
        return indicatorDiv;
    }

    function scrollToBottom() {
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }
});
