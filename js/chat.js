/**
 * Chat module for message handling and real-time communication
 */

// BroadcastChannel for cross-tab communication (simulating WebSocket)
const ChatSync = {
    channel: null,
    listeners: [],
    
    /**
     * Initialize the broadcast channel
     */
    init() {
        if ('BroadcastChannel' in window) {
            this.channel = new BroadcastChannel('chat_app_channel');
            
            this.channel.onmessage = (event) => {
                this.listeners.forEach(listener => {
                    listener(event.data);
                });
            };
        } else {
            // Fallback for browsers without BroadcastChannel
            window.addEventListener('storage', (event) => {
                if (event.key === 'chat_sync') {
                    const data = JSON.parse(event.newValue);
                    this.listeners.forEach(listener => {
                        listener(data);
                    });
                }
            });
        }
    },
    
    /**
     * Broadcast a message to all tabs/windows
     */
    broadcast(data) {
        if (this.channel) {
            this.channel.postMessage(data);
        } else {
            // Fallback: use localStorage
            localStorage.setItem('chat_sync', JSON.stringify({
                ...data,
                timestamp: Date.now()
            }));
        }
    },
    
    /**
     * Add a listener for incoming messages
     */
    addListener(callback) {
        this.listeners.push(callback);
    },
    
    /**
     * Remove a listener
     */
    removeListener(callback) {
        this.listeners = this.listeners.filter(l => l !== callback);
    }
};

const Chat = {
    typingTimeout: null,
    isTyping: false,
    
    /**
     * Initialize chat
     */
    init() {
        ChatSync.init();
        
        // Initialize messages storage
        if (!Utils.storage.get('chatMessages')) {
            Utils.storage.set('chatMessages', {});
        }
        
        // Listen for incoming messages
        ChatSync.addListener((data) => {
            this.handleIncomingEvent(data);
        });
    },
    
    /**
     * Handle incoming events from other tabs
     */
    handleIncomingEvent(data) {
        const currentUser = Auth.getCurrentUser();
        const currentRoom = Rooms.getCurrentRoom();
        
        switch (data.type) {
            case 'new_message':
                if (currentRoom && data.roomId === currentRoom.id) {
                    // Only add message if it's from another user
                    if (data.message.senderId !== currentUser?.id) {
                        this.displayMessage(data.message, false);
                        this.scrollToBottom();
                    }
                }
                break;
                
            case 'user_joined':
                App.updateOnlineUsers();
                break;
                
            case 'user_left':
                App.updateOnlineUsers();
                break;
                
            case 'user_joined_room':
                if (currentRoom && data.roomId === currentRoom.id) {
                    App.updateRoomMembers();
                    if (data.user.id !== currentUser?.id) {
                        this.displaySystemMessage(`${data.user.username} joined the room`);
                    }
                }
                break;
                
            case 'user_left_room':
                if (currentRoom && data.roomId === currentRoom.id) {
                    App.updateRoomMembers();
                    if (data.user.id !== currentUser?.id) {
                        this.displaySystemMessage(`${data.user.username} left the room`);
                    }
                }
                break;
                
            case 'room_created':
                App.renderRoomList();
                break;
                
            case 'room_deleted':
                if (currentRoom && data.roomId === currentRoom.id) {
                    Utils.showNotification('This room has been deleted', 'warning');
                    App.showWelcomeScreen();
                }
                App.renderRoomList();
                break;
                
            case 'typing':
                if (currentRoom && data.roomId === currentRoom.id) {
                    if (data.userId !== currentUser?.id) {
                        this.showTypingIndicator(data.username);
                    }
                }
                break;
                
            case 'stop_typing':
                if (currentRoom && data.roomId === currentRoom.id) {
                    if (data.userId !== currentUser?.id) {
                        this.hideTypingIndicator();
                    }
                }
                break;
        }
    },
    
    /**
     * Send a message
     */
    sendMessage(text) {
        const user = Auth.getCurrentUser();
        const room = Rooms.getCurrentRoom();
        
        if (!user || !room) {
            return { success: false, error: 'Not logged in or no room selected' };
        }
        
        const trimmedText = text.trim();
        if (!trimmedText) {
            return { success: false, error: 'Message cannot be empty' };
        }
        
        if (trimmedText.length > 1000) {
            return { success: false, error: 'Message is too long (max 1000 characters)' };
        }
        
        // Create message object
        const message = {
            id: Utils.generateId(),
            roomId: room.id,
            senderId: user.id,
            senderName: user.username,
            senderColor: user.avatarColor,
            text: trimmedText,
            timestamp: Date.now()
        };
        
        // Save message to storage
        const allMessages = Utils.storage.get('chatMessages', {});
        if (!allMessages[room.id]) {
            allMessages[room.id] = [];
        }
        allMessages[room.id].push(message);
        
        // Keep only last 100 messages per room
        if (allMessages[room.id].length > 100) {
            allMessages[room.id] = allMessages[room.id].slice(-100);
        }
        
        Utils.storage.set('chatMessages', allMessages);
        
        // Display message locally
        this.displayMessage(message, true);
        this.scrollToBottom();
        
        // Broadcast message to other tabs
        ChatSync.broadcast({
            type: 'new_message',
            roomId: room.id,
            message: message
        });
        
        // Stop typing indicator
        this.stopTyping();
        
        return { success: true, message: message };
    },
    
    /**
     * Get messages for a room
     */
    getMessages(roomId) {
        const allMessages = Utils.storage.get('chatMessages', {});
        return allMessages[roomId] || [];
    },
    
    /**
     * Display a message in the chat
     */
    displayMessage(message, isOwn) {
        const messagesContainer = document.getElementById('messages');
        const currentUser = Auth.getCurrentUser();
        
        const isOwnMessage = isOwn || message.senderId === currentUser?.id;
        
        const messageElement = document.createElement('div');
        messageElement.className = `message ${isOwnMessage ? 'own' : ''}`;
        messageElement.dataset.messageId = message.id;
        
        const formattedText = Utils.parseFormatting(message.text);
        const formattedTime = Utils.formatTime(message.timestamp);
        
        messageElement.innerHTML = `
            <div class="avatar small" style="background-color: ${message.senderColor}">
                ${Utils.getInitials(message.senderName)}
            </div>
            <div class="message-content">
                <div class="message-header">
                    <span class="message-sender">${Utils.escapeHtml(message.senderName)}</span>
                    <span class="message-time">${formattedTime}</span>
                </div>
                <div class="message-text">${formattedText}</div>
            </div>
        `;
        
        messagesContainer.appendChild(messageElement);
    },
    
    /**
     * Display a system message
     */
    displaySystemMessage(text) {
        const messagesContainer = document.getElementById('messages');
        
        const messageElement = document.createElement('div');
        messageElement.className = 'system-message';
        messageElement.innerHTML = `<span>${Utils.escapeHtml(text)}</span>`;
        
        messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    },
    
    /**
     * Load and display messages for a room
     */
    loadMessages(roomId) {
        const messagesContainer = document.getElementById('messages');
        messagesContainer.innerHTML = '';
        
        const messages = this.getMessages(roomId);
        const currentUser = Auth.getCurrentUser();
        
        messages.forEach(message => {
            this.displayMessage(message, message.senderId === currentUser?.id);
        });
        
        this.scrollToBottom();
    },
    
    /**
     * Scroll messages to bottom
     */
    scrollToBottom() {
        const container = document.getElementById('messages-container');
        setTimeout(() => {
            container.scrollTop = container.scrollHeight;
        }, 50);
    },
    
    /**
     * Handle typing indicator
     */
    startTyping() {
        if (this.isTyping) return;
        
        const user = Auth.getCurrentUser();
        const room = Rooms.getCurrentRoom();
        
        if (!user || !room) return;
        
        this.isTyping = true;
        
        ChatSync.broadcast({
            type: 'typing',
            roomId: room.id,
            userId: user.id,
            username: user.username
        });
        
        // Auto stop typing after 3 seconds
        this.typingTimeout = setTimeout(() => {
            this.stopTyping();
        }, 3000);
    },
    
    /**
     * Stop typing indicator
     */
    stopTyping() {
        if (!this.isTyping) return;
        
        const user = Auth.getCurrentUser();
        const room = Rooms.getCurrentRoom();
        
        if (!user || !room) return;
        
        this.isTyping = false;
        
        if (this.typingTimeout) {
            clearTimeout(this.typingTimeout);
        }
        
        ChatSync.broadcast({
            type: 'stop_typing',
            roomId: room.id,
            userId: user.id
        });
    },
    
    /**
     * Show typing indicator
     */
    showTypingIndicator(username) {
        const indicator = document.getElementById('typing-indicator');
        indicator.classList.add('active');
        indicator.innerHTML = `
            <span></span><span></span><span></span>
            <span class="typing-text">${Utils.escapeHtml(username)} is typing...</span>
        `;
    },
    
    /**
     * Hide typing indicator
     */
    hideTypingIndicator() {
        const indicator = document.getElementById('typing-indicator');
        indicator.classList.remove('active');
    },
    
    /**
     * Clear chat
     */
    clearChat() {
        const messagesContainer = document.getElementById('messages');
        messagesContainer.innerHTML = '';
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { Chat, ChatSync };
}