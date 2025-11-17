class WebSocketClient {
    constructor() {
        this.stompClient = null;
        this.isConnected = false;
        this.userId = null;
        this.login = null;
        this.keyPair = null;
        this.publicKeys = new Map();
        this.conversations = new Map();
        this.activeConversation = null;

        this.initializeElements();
        this.setupEventListeners();

        this.conversations.set('broadcast', {
            type: 'broadcast',
            messages: [],
            displayName: '📢 Broadcast'
        });
    }

    initializeElements() {
        this.statusElement = document.getElementById('status');
        this.connectBtn = document.getElementById('connectBtn');
        this.disconnectBtn = document.getElementById('disconnectBtn');
        this.connectionSection = document.getElementById('connectionSection');

        this.loginSection = document.getElementById('loginSection');
        this.loginInput = document.getElementById('loginInput');
        this.loginBtn = document.getElementById('loginBtn');

        this.userInfoSection = document.getElementById('userInfoSection');
        this.userLoginElement = document.getElementById('userLogin');
        this.userIdElement = document.getElementById('userId');
        this.userPublicKeyElement = document.getElementById('userPublicKey');

        this.messageSection = document.getElementById('messageSection');
        this.receiverInput = document.getElementById('receiverInput');
        this.publicKeyBtn = document.getElementById('publicKeyBtn');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.broadcastBtn = document.getElementById('broadcastBtn');

        this.publicKeysSection = document.getElementById('publicKeysSection');
        this.publicKeysList = document.getElementById('publicKeysList');

        this.messageCountElement = document.getElementById('messageCount');
        this.messagesContainer = document.getElementById('messagesContainer');

        this.errorSection = document.getElementById('errorSection');
        this.errorMessage = document.getElementById('errorMessage');
    }

    setupEventListeners() {
        this.loginInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });

        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    async generateKeyPair() {
        try {
            this.keyPair = await window.crypto.subtle.generateKey(
                {
                    name: "RSA-OAEP",
                    modulusLength: 2048,
                    publicExponent: new Uint8Array([1, 0, 1]),
                    hash: "SHA-256",
                },
                true,
                ["encrypt", "decrypt"]
            );

            const publicKeyBuffer = await window.crypto.subtle.exportKey("spki", this.keyPair.publicKey);
            const publicKeyBase64 = this.arrayBufferToBase64(publicKeyBuffer);

            return publicKeyBase64;
        } catch (error) {
            throw new Error('Failed to generate key pair: ' + error.message);
        }
    }

    async encryptMessage(message, publicKeyBase64) {
        try {
            const publicKeyBuffer = this.base64ToArrayBuffer(publicKeyBase64);
            const publicKey = await window.crypto.subtle.importKey(
                "spki",
                publicKeyBuffer,
                {
                    name: "RSA-OAEP",
                    hash: "SHA-256",
                },
                true,
                ["encrypt"]
            );

            const encodedMessage = new TextEncoder().encode(message);
            const encryptedBuffer = await window.crypto.subtle.encrypt(
                {
                    name: "RSA-OAEP",
                },
                publicKey,
                encodedMessage
            );

            return this.arrayBufferToBase64(encryptedBuffer);
        } catch (error) {
            throw new Error('Encryption failed: ' + error.message);
        }
    }

    async decryptMessage(encryptedMessageBase64) {
        try {
            const encryptedBuffer = this.base64ToArrayBuffer(encryptedMessageBase64);
            const decryptedBuffer = await window.crypto.subtle.decrypt(
                {
                    name: "RSA-OAEP",
                },
                this.keyPair.privateKey,
                encryptedBuffer
            );

            return new TextDecoder().decode(decryptedBuffer);
        } catch (error) {
            throw new Error('Decryption failed: ' + error.message);
        }
    }

    arrayBufferToBase64(buffer) {
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }

    base64ToArrayBuffer(base64) {
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes.buffer;
    }

    connect() {
        try {
            const socket = new SockJS('https://wowo0kckgkwwscwwggcc4ogo.wrss-wita.pl/ws');
            this.stompClient = Stomp.over(socket);
            this.stompClient.debug = null;

            this.stompClient.connect({},
                (frame) => {
                    this.isConnected = true;
                    this.updateConnectionStatus();
                    this.hideError();
                    console.log('Connected');
                },
                (error) => {
                    this.isConnected = false;
                    this.updateConnectionStatus();
                    this.showError('Connection failed: ' + error);
                }
            );

        } catch (error) {
            this.showError('Failed to connect: ' + error);
        }
    }

    disconnect() {
        if (this.stompClient && this.isConnected) {
            this.stompClient.disconnect(() => {
                console.log('Disconnected');
            });
        }
        this.stompClient = null;
        this.isConnected = false;
        this.userId = null;
        this.login = null;
        this.keyPair = null;
        this.updateConnectionStatus();
        this.hideAllSections();
        this.showLoginSection();
    }

    async handleLogin() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Please connect first!');
            return;
        }

        const login = this.loginInput.value.trim();
        if (!login) {
            this.showError('Please enter a login');
            return;
        }

        try {
            this.showInfo('Generating RSA key pair...');
            const publicKey = await this.generateKeyPair();

            this.login = login;

            this.stompClient.subscribe(`/topic/register/${login}`, (message) => {
                const response = JSON.parse(message.body);
                this.handleRegisterResponse(response, publicKey);
            });

            this.stompClient.subscribe('/topic/all', (message) => {
                const history = JSON.parse(message.body);
                this.updateConversationMessages('broadcast', history.messages);
            });

            this.stompClient.send('/app/register', {}, JSON.stringify({
                login: login,
                publicKey: publicKey
            }));

        } catch (error) {
            this.showError('Login failed: ' + error.message);
        }
    }

    handleRegisterResponse(response, publicKey) {
        this.userId = response.userId;
        this.publicKeys.set(this.userId, publicKey);

        this.updateUserInfo();
        this.showUserInfoSection();
        this.showMessageSection();
        this.updatePublicKeysList();

        this.stompClient.subscribe(`/topic/user/${this.userId}`, async (message) => {
            const history = JSON.parse(message.body);
            const decryptedMessages = await this.decryptMessages(history.messages);
            this.processAllMessages(decryptedMessages);
        });

        this.showConversation('broadcast');
        this.showSuccess('Logged in successfully! Key pair generated.');
    }

    async decryptMessages(messages) {
        const decryptedMessages = [];

        for (const message of messages) {
            try {
                if (message.receiverId !== null && message.content.length > 100) {
                    const decryptedContent = await this.decryptMessage(message.content);
                    decryptedMessages.push({
                        ...message,
                        content: decryptedContent
                    });
                } else {
                    decryptedMessages.push(message);
                }
            } catch (error) {
                decryptedMessages.push({
                    ...message,
                    content: '🔒 [Encrypted message - decryption failed]'
                });
            }
        }

        return decryptedMessages;
    }

    getConversationKey(senderId, receiverId) {
        if (receiverId === null) return 'broadcast';
        const participants = [senderId, receiverId].sort((a, b) => a - b);
        return `${participants[0]}-${participants[1]}`;
    }

    getConversationDisplayName(conversationKey) {
        if (conversationKey === 'broadcast') return '📢 Broadcast';
        const [user1, user2] = conversationKey.split('-').map(Number);
        const otherUserId = user1 === this.userId ? user2 : user1;
        return `💬 User ${otherUserId}`;
    }

    async processAllMessages(allMessages) {
        const broadcastMessages = this.conversations.get('broadcast')?.messages || [];
        this.conversations.clear();

        this.conversations.set('broadcast', {
            type: 'broadcast',
            messages: [...broadcastMessages],
            displayName: '📢 Broadcast'
        });

        allMessages.forEach(message => {
            if (message.receiverId === null) {
                const broadcastConv = this.conversations.get('broadcast');
                if (!broadcastConv.messages.some(m =>
                    m.senderId === message.senderId &&
                    m.content === message.content &&
                    m.timestamp === message.timestamp)) {
                    broadcastConv.messages.push(message);
                }
            } else {
                const conversationKey = this.getConversationKey(message.senderId, message.receiverId);
                if (!this.conversations.has(conversationKey)) {
                    this.conversations.set(conversationKey, {
                        type: 'private',
                        messages: [],
                        displayName: this.getConversationDisplayName(conversationKey)
                    });
                }
                const conversation = this.conversations.get(conversationKey);
                if (!conversation.messages.some(m =>
                    m.senderId === message.senderId &&
                    m.receiverId === message.receiverId &&
                    m.content === message.content &&
                    m.timestamp === message.timestamp)) {
                    conversation.messages.push(message);
                }
            }
        });

        this.conversations.forEach((conversation) => {
            conversation.messages.sort((a, b) => a.timestamp - b.timestamp);
        });

        this.updateConversationList();

        if (this.activeConversation) {
            this.displayConversation(this.activeConversation);
        } else {
            this.showConversation('broadcast');
        }
    }

    updateConversationMessages(conversationKey, newMessages) {
        if (!this.conversations.has(conversationKey)) {
            this.conversations.set(conversationKey, {
                type: conversationKey === 'broadcast' ? 'broadcast' : 'private',
                messages: [...newMessages],
                displayName: this.getConversationDisplayName(conversationKey)
            });
        } else {
            const conversation = this.conversations.get(conversationKey);
            conversation.messages = [...newMessages];
        }

        if (this.activeConversation === conversationKey) {
            this.displayConversation(conversationKey);
        }

        this.updateConversationList();
    }

    displayConversation(conversationKey) {
        this.activeConversation = conversationKey;
        const conversation = this.conversations.get(conversationKey);

        if (!conversation) return;

        this.messageCountElement.textContent = conversation.messages.length;
        this.messagesContainer.innerHTML = '';

        if (conversation.messages.length === 0) {
            this.messagesContainer.innerHTML = '<div style="text-align: center; color: #999; padding: 20px;">No messages</div>';
            return;
        }

        conversation.messages.forEach((msg) => {
            const messageElement = document.createElement('div');
            messageElement.className = `message ${msg.senderId === this.userId ? 'my-message' : 'other-message'}`;

            const direction = msg.receiverId ? `→ To: ${msg.receiverId}` : '→ Broadcast';
            const time = new Date(msg.timestamp).toLocaleTimeString();
            const encryptedIcon = msg.receiverId && msg.senderId !== this.userId ? ' 🔒' : '';

            messageElement.innerHTML = `
                <div class="message-header">
                    From: ${msg.senderId} ${msg.senderId === this.userId ? '(You)' : ''} ${direction}
                    <span style="float: right;">${time}${encryptedIcon}</span>
                </div>
                <div>${msg.content}</div>
            `;

            this.messagesContainer.appendChild(messageElement);
        });

        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    updateConversationList() {
        if (this.conversations.size === 0) {
            this.publicKeysSection.style.display = 'none';
            return;
        }

        this.publicKeysSection.style.display = 'block';
        this.publicKeysList.innerHTML = '<h4>Conversations</h4>';

        this.conversations.forEach((conversation, key) => {
            const conversationElement = document.createElement('div');
            conversationElement.className = `conversation-item ${key === this.activeConversation ? 'active' : ''}`;
            conversationElement.style.cssText = `
                padding: 8px; margin: 5px 0; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;
                background: ${key === this.activeConversation ? '#e6f7ff' : 'white'}; transition: background-color 0.2s;
            `;
            conversationElement.innerHTML = `
                <strong>${conversation.displayName}</strong>
                <span style="float: right; color: #666; font-size: 12px;">${conversation.messages.length} messages</span>
            `;
            conversationElement.onclick = () => this.showConversation(key);
            this.publicKeysList.appendChild(conversationElement);
        });

        const refreshButton = document.createElement('button');
        refreshButton.textContent = '🔄 Refresh Messages';
        refreshButton.style.cssText = 'margin-top: 10px; padding: 5px 10px; background: #28a745; color: white; border: none; border-radius: 4px; cursor: pointer;';
        refreshButton.onclick = () => this.requestAllMessages();
        this.publicKeysList.appendChild(refreshButton);
    }

    showConversation(conversationKey) {
        this.displayConversation(conversationKey);
        this.updateConversationList();

        if (conversationKey !== 'broadcast') {
            const [user1, user2] = conversationKey.split('-').map(Number);
            const otherUserId = user1 === this.userId ? user2 : user1;
            this.receiverInput.value = otherUserId;
        } else {
            this.receiverInput.value = '';
        }
    }

    requestAllMessages() {
        if (!this.isConnected || !this.stompClient || !this.userId) {
            this.showError('Not connected or not logged in');
            return;
        }

        this.stompClient.subscribe(`/topic/allMessages/${this.userId}`, async (message) => {
            const history = JSON.parse(message.body);
            const decryptedMessages = await this.decryptMessages(history.messages);
            this.processAllMessages(decryptedMessages);
        });

        this.stompClient.send('/app/getAllMessages', {}, JSON.stringify({ userId: this.userId }));
    }

    async requestPublicKey() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const targetUserId = this.receiverInput.value.trim();
        if (!targetUserId) {
            this.showError('Please enter a user ID');
            return;
        }

        this.stompClient.subscribe(`/topic/publicKey/${targetUserId}`, (message) => {
            const response = JSON.parse(message.body);
            this.publicKeys.set(response.userId, response.publicKey);
            this.updatePublicKeysList();
            this.showSuccess(`Got public key for User ${response.userId}`);
        });

        this.stompClient.send('/app/getPublicKey', {}, JSON.stringify({ userId: parseInt(targetUserId) }));
    }

    async sendMessage() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const message = this.messageInput.value.trim();
        const receiverId = this.receiverInput.value.trim();

        if (!message) {
            this.showError('Please enter a message');
            return;
        }

        if (!receiverId) {
            this.showError('Please enter a receiver ID');
            return;
        }

        try {
            const numericReceiverId = parseInt(receiverId);
            let finalContent = message;

            if (this.publicKeys.has(numericReceiverId)) {
                const recipientPublicKey = this.publicKeys.get(numericReceiverId);
                finalContent = await this.encryptMessage(message, recipientPublicKey);
                this.showSuccess('🔒 Message encrypted and sent!');
            } else {
                this.showError('No public key for recipient. Getting public key...');
                await this.requestPublicKey();
                return;
            }

            const messageObj = {
                senderId: this.userId,
                receiverId: numericReceiverId,
                content: finalContent,
                timestamp: Date.now()
            };

            this.stompClient.send('/app/message', {}, JSON.stringify(messageObj));

            const conversationKey = this.getConversationKey(this.userId, numericReceiverId);
            if (this.conversations.has(conversationKey)) {
                const conversation = this.conversations.get(conversationKey);
                conversation.messages.push({
                    senderId: this.userId,
                    receiverId: numericReceiverId,
                    content: message,
                    timestamp: Date.now()
                });
                this.displayConversation(conversationKey);
            }

            this.messageInput.value = '';

        } catch (error) {
            this.showError('Failed to send message: ' + error.message);
        }
    }

    sendBroadcast() {
        if (!this.isConnected || !this.stompClient) {
            this.showError('Not connected');
            return;
        }

        const message = this.messageInput.value.trim();
        if (!message) {
            this.showError('Please enter a message');
            return;
        }

        const messageObj = {
            senderId: this.userId,
            receiverId: null,
            content: message,
            timestamp: Date.now()
        };

        this.stompClient.send('/app/message', {}, JSON.stringify(messageObj));

        const broadcastConversation = this.conversations.get('broadcast');
        broadcastConversation.messages.push(messageObj);
        this.displayConversation('broadcast');

        this.messageInput.value = '';
    }

    updateConnectionStatus() {
        this.statusElement.textContent = this.isConnected ? 'Connected' : 'Disconnected';
        this.connectionSection.className = this.isConnected ? 'section connected' : 'section disconnected';
        this.connectBtn.disabled = this.isConnected;
        this.disconnectBtn.disabled = !this.isConnected;
    }

    updateUserInfo() {
        this.userLoginElement.textContent = this.login;
        this.userIdElement.textContent = this.userId;
        this.userPublicKeyElement.textContent = this.publicKeys.get(this.userId)?.substring(0, 50) + '...';
    }

    updatePublicKeysList() {
        if (this.publicKeys.size > 0) {
            let keysElement = this.publicKeysList.querySelector('.public-keys-container');
            if (!keysElement) {
                keysElement = document.createElement('div');
                keysElement.className = 'public-keys-container';
                keysElement.innerHTML = '<h4>Public Keys 🔑</h4>';
                this.publicKeysList.appendChild(keysElement);
            }

            keysElement.innerHTML = '<h4>Public Keys 🔑</h4>';
            this.publicKeys.forEach((key, userId) => {
                const keyElement = document.createElement('div');
                keyElement.style.cssText = 'margin: 5px 0; padding: 5px; background: #f8f9fa; border-radius: 3px;';
                keyElement.innerHTML = `
                    <strong>User ${userId}:</strong> 
                    <span class="public-key">${key.substring(0, 50)}...</span>
                    ${userId === this.userId ? ' (You)' : ''}
                `;
                keysElement.appendChild(keyElement);
            });
        }
    }

    showLoginSection() {
        this.loginSection.style.display = 'block';
        this.userInfoSection.style.display = 'none';
        this.messageSection.style.display = 'none';
        this.publicKeysSection.style.display = 'none';
    }

    showUserInfoSection() {
        this.userInfoSection.style.display = 'block';
        this.loginSection.style.display = 'none';
    }

    showMessageSection() {
        this.messageSection.style.display = 'block';
        this.publicKeysSection.style.display = 'block';
    }

    hideAllSections() {
        this.loginSection.style.display = 'none';
        this.userInfoSection.style.display = 'none';
        this.messageSection.style.display = 'none';
        this.publicKeysSection.style.display = 'none';
    }

    showError(message) {
        this.errorMessage.textContent = message;
        this.errorSection.style.display = 'block';
        this.errorSection.style.background = '#ffebee';
        this.errorSection.style.color = '#f44336';
        setTimeout(() => this.hideError(), 5000);
    }

    showSuccess(message) {
        this.errorMessage.textContent = message;
        this.errorSection.style.display = 'block';
        this.errorSection.style.background = '#e8f5e8';
        this.errorSection.style.color = '#2e7d32';
        setTimeout(() => this.hideError(), 3000);
    }

    showInfo(message) {
        this.errorMessage.textContent = message;
        this.errorSection.style.display = 'block';
        this.errorSection.style.background = '#e3f2fd';
        this.errorSection.style.color = '#1565c0';
        setTimeout(() => this.hideError(), 3000);
    }

    hideError() {
        this.errorSection.style.display = 'none';
    }
}

let client = new WebSocketClient();

function connect() { client.connect(); }
function disconnect() { client.disconnect(); }
function handleLogin() { client.handleLogin(); }
function requestPublicKey() { client.requestPublicKey(); }
function sendMessage() { client.sendMessage(); }
function sendBroadcast() { client.sendBroadcast(); }
function refreshAllMessages() { client.requestAllMessages(); }