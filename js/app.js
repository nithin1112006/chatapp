/**
 * Main Application Controller
 */

const App = {
    /**
     * Initialize the application
     */
    init() {
        // Initialize modules
        Chat.init();
        Rooms.init();
        
        // Check for existing session
        if (Auth.init()) {
            Auth.registerOnline();
            this.showChatScreen();
        } else {
            this.showLoginScreen();
        }
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Periodic updates
        setInterval(() => {
            this.updateOnlineUsers();
            this.updateRoomMembers();
        }, 5000);
    },
    
    /**
     * Setup all event listeners
     */
    setupEventListeners() {
        // Login form
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });
        
        // Logout button
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.handleLogout();
        });
        
        // Mobile sidebar toggle
        document.getElementById('toggle-sidebar').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('active');
        });
        
        document.getElementById('close-sidebar').addEventListener('click', () => {
            document.getElementById('sidebar').classList.remove('active');
        });
        
        // Create room button
        document.getElementById('create-room-btn').addEventListener('click', () => {
            this.showModal('create-room-modal');
        });
        
        // Create room form
        document.getElementById('create-room-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleCreateRoom();
        });
        
        // Room info button
        document.getElementById('room-info-btn').addEventListener('click', () => {
            this.showRoomInfo();
        });
        
        // Leave room button
        document.getElementById('leave-room-btn').addEventListener('click', () => {
            this.handleLeaveRoom();
        });
        
        // Message form
        document.getElementById('message-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSendMessage();
        });
        
        // Message input
        const messageInput = document.getElementById('message-input');
        messageInput.addEventListener('input', () => {
            this.handleMessageInput();
        });
        
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });
        
        // Formatting buttons
        document.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.handleFormatting(btn.dataset.format);
            });
        });
        
        // Emoji button
        document.getElementById('emoji-btn').addEventListener('click', () => {
            this.toggleEmojiPicker();
        });
        
        // Modal close buttons
        document.querySelectorAll('.modal-close, .modal-cancel, .modal-overlay').forEach(el => {
            el.addEventListener('click', () => {
                this.closeAllModals();
            });
        });
        
        // Close sidebar on room selection (mobile)
        document.addEventListener('click', (e) => {
            if (e.target.closest('.room-item')) {
                if (window.innerWidth <= 768) {
                    document.getElementById('sidebar').classList.remove('active');
                }
            }
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + B for bold
            if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
                e.preventDefault();
                this.handleFormatting('bold');
            }
            // Ctrl/Cmd + I for italic
            if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
                e.preventDefault();
                this.handleFormatting('italic');
            }
            // Ctrl/Cmd + U for underline
            if ((e.ctrlKey || e.metaKey) && e.key === 'u') {
                e.preventDefault();
                this.handleFormatting('underline');
            }
            // Escape to close modals
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
        
        // Initialize emoji picker
        this.initEmojiPicker();
    },
    
    /**
     * Handle login
     */
    handleLogin() {
        const username = document.getElementById('username').value;
        const avatarColor = document.querySelector('input[name="avatar-color"]:checked').value;
        const errorElement = document.getElementById('username-error');
        
        const result = Auth.login(username, avatarColor);
        
        if (result.success) {
            errorElement.textContent = '';
            Utils.showNotification(`Welcome, ${result.user.username}!`, 'success');
            this.showChatScreen();
        } else {
            errorElement.textContent = result.error;
        }
    },
    
    /**
     * Handle logout
     */
    handleLogout() {
        Rooms.leaveRoom();
        Auth.logout();
        Utils.showNotification('You have been logged out', 'info');
        this.showLoginScreen();
    },
    
    /**
     * Handle create room
     */
    handleCreateRoom() {
        const name = document.getElementById('room-name').value;
        const description = document.getElementById('room-description').value;
        
        const result = Rooms.createRoom(name, description);
        
        if (result.success) {
            Utils.showNotification(`Room "${result.room.name}" created!`, 'success');
            this.closeAllModals();
            document.getElementById('create-room-form').reset();
            this.renderRoomList();
            this.joinRoom(result.room.id);
        } else {
            Utils.showNotification(result.error, 'error');
        }
    },
    
    /**
     * Join a room
     */
    joinRoom(roomId) {
        const result = Rooms.joinRoom(roomId);
        
        if (result.success) {
            this.showChatArea(result.room);
            Chat.loadMessages(roomId);
            this.renderRoomList();
            this.updateRoomMembers();
        } else {
            Utils.showNotification(result.error, 'error');
        }
    },
    
    /**
     * Handle leave room
     */
    handleLeaveRoom() {
        Rooms.leaveRoom();
        this.closeAllModals();
        this.showWelcomeScreen();
        this.renderRoomList();
        Utils.showNotification('You left the room', 'info');
    },
    
    /**
     * Handle send message
     */
    handleSendMessage() {
        const input = document.getElementById('message-input');
        const text = input.value;
        
        if (!text.trim()) return;
        
        const result = Chat.sendMessage(text);
        
        if (result.success) {
            input.value = '';
            this.updateSendButton();
            this.autoResizeTextarea(input);
        } else {
            Utils.showNotification(result.error, 'error');
        }
    },
    
    /**
     * Handle message input changes
     */
    handleMessageInput() {
        const input = document.getElementById('message-input');
        this.updateSendButton();
        this.autoResizeTextarea(input);
        Chat.startTyping();
    },
    
    /**
     * Update send button state
     */
    updateSendButton() {
        const input = document.getElementById('message-input');
        const sendBtn = document.getElementById('send-btn');
        sendBtn.disabled = !input.value.trim();
    },
    
    /**
     * Auto resize textarea
     */
    autoResizeTextarea(textarea) {
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    },
    
    /**
     * Handle text formatting
     */
    handleFormatting(format) {
        const input = document.getElementById('message-input');
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const text = input.value;
        const selectedText = text.substring(start, end);
        
        let formattedText = '';
        let cursorOffset = 0;
        
        switch (format) {
            case 'bold':
                formattedText = `**${selectedText}**`;
                cursorOffset = 2;
                break;
            case 'italic':
                formattedText = `*${selectedText}*`;
                cursorOffset = 1;
                break;
            case 'underline':
                formattedText = `~~${selectedText}~~`;
                cursorOffset = 2;
                break;
            case 'code':
                formattedText = `\`${selectedText}\``;
                cursorOffset = 1;
                break;
            case 'link':
                const url = prompt('Enter URL:');
                if (url) {
                    formattedText = url;
                } else {
                    return;
                }
                break;
        }
        
        const newText = text.substring(0, start) + formattedText + text.substring(end);
        input.value = newText;
        
        // Set cursor position
        const newPosition = selectedText ? start + formattedText.length : start + cursorOffset;
        input.setSelectionRange(newPosition, newPosition);
        input.focus();
        
        this.updateSendButton();
    },
    
    /**
     * Initialize emoji picker
     */
    initEmojiPicker() {
        const emojiList = document.querySelector('.emoji-list');
        
        Utils.emojis.forEach(emoji => {
            const emojiItem = document.createElement('span');
            emojiItem.className = 'emoji-item';
            emojiItem.textContent = emoji;
            emojiItem.addEventListener('click', () => {
                this.insertEmoji(emoji);
            });
            emojiList.appendChild(emojiItem);
        });
    },
    
    /**
     * Toggle emoji picker
     */
    toggleEmojiPicker() {
        const picker = document.getElementById('emoji-picker');
        picker.classList.toggle('active');
    },
    
    /**
     * Insert emoji into message input
     */
    insertEmoji(emoji) {
        const input = document.getElementById('message-input');
        const start = input.selectionStart;
        const text = input.value;
        
        input.value = text.substring(0, start) + emoji + text.substring(start);
        input.setSelectionRange(start + emoji.length, start + emoji.length);
        input.focus();
        
        this.updateSendButton();
        this.toggleEmojiPicker();
    },
    
    /**
     * Show login screen
     */
    showLoginScreen() {
        document.getElementById('login-screen').classList.add('active');
        document.getElementById('chat-screen').classList.remove('active');
        document.getElementById('username').value = '';
        document.getElementById('username').focus();
    },
    
    /**
     * Show chat screen
     */
    showChatScreen() {
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('chat-screen').classList.add('active');
        
        // Update user info
        const user = Auth.getCurrentUser();
        document.getElementById('user-initial').textContent = Utils.getInitials(user.username);
        document.getElementById('user-avatar').style.backgroundColor = user.avatarColor;
        document.getElementById('display-username').textContent = user.username;
        
        // Render rooms and users
        this.renderRoomList();
        this.updateOnlineUsers();
        
        // Show welcome screen by default
        this.showWelcomeScreen();
    },
    
    /**
     * Show welcome screen
     */
    showWelcomeScreen() {
        document.getElementById('welcome-screen').style.display = 'flex';
        document.getElementById('messages-container').classList.remove('active');
        document.getElementById('message-input-container').classList.remove('active');
        document.getElementById('current-room-name').textContent = 'Select a Room';
        document.getElementById('room-member-count').textContent = '0';
    },
    
    /**
     * Show chat area for a room
     */
    showChatArea(room) {
        document.getElementById('welcome-screen').style.display = 'none';
        document.getElementById('messages-container').classList.add('active');
        document.getElementById('message-input-container').classList.add('active');
        document.getElementById('current-room-name').textContent = room.name;
        document.getElementById('message-input').focus();
        Chat.clearChat();
    },
    
    /**
     * Render room list
     */
    renderRoomList() {
        const roomList = document.getElementById('room-list');
        const rooms = Rooms.getAllRooms();
        const currentRoom = Rooms.getCurrentRoom();
        
        roomList.innerHTML = '';
        
        Object.values(rooms).forEach(room => {
            const isActive = currentRoom && currentRoom.id === room.id;
            const members = Rooms.getRoomMembers(room.id);
            
            const roomElement = document.createElement('div');
            roomElement.className = `room-item ${isActive ? 'active' : ''}`;
            roomElement.dataset.roomId = room.id;
            
            roomElement.innerHTML = `
                <div class="room-icon">
                    <i class="fas ${room.icon || 'fa-hashtag'}"></i>
                </div>
                <div class="room-item-info">
                    <span class="room-item-name">${Utils.escapeHtml(room.name)}</span>
                    <span class="room-item-members">
                        <i class="fas fa-user"></i> ${members.length} online
                    </span>
                </div>
            `;
            
            roomElement.addEventListener('click', () => {
                if (!isActive) {
                    this.joinRoom(room.id);
                }
            });
            
            roomList.appendChild(roomElement);
        });
    },
    
    /**
     * Update online users list
     */
    updateOnlineUsers() {
        const onlineUsersList = document.getElementById('online-users');
        const onlineCount = document.getElementById('online-count');
        const users = Auth.getOnlineUsers();
        const currentUser = Auth.getCurrentUser();
        
        onlineCount.textContent = users.length;
        onlineUsersList.innerHTML = '';
        
        users.forEach(user => {
            const isCurrentUser = currentUser && user.id === currentUser.id;
            
            const userElement = document.createElement('div');
            userElement.className = 'online-user';
            
            userElement.innerHTML = `
                <div class="avatar small" style="background-color: ${user.avatarColor}">
                    ${Utils.getInitials(user.username)}
                </div>
                <span class="user-name">
                    ${Utils.escapeHtml(user.username)}
                    ${isCurrentUser ? ' (You)' : ''}
                </span>
            `;
            
            onlineUsersList.appendChild(userElement);
        });
    },
    
    /**
     * Update room members count
     */
    updateRoomMembers() {
        const currentRoom = Rooms.getCurrentRoom();
        if (!currentRoom) return;
        
        const members = Rooms.getRoomMembers(currentRoom.id);
        document.getElementById('room-member-count').textContent = members.length;
    },
    
    /**
     * Show room info modal
     */
    showRoomInfo() {
        const currentRoom = Rooms.getCurrentRoom();
        if (!currentRoom) {
            Utils.showNotification('No room selected', 'warning');
            return;
        }
        
        document.getElementById('info-room-name').textContent = currentRoom.name;
        document.getElementById('info-room-description').textContent = 
            currentRoom.description || 'No description';
        document.getElementById('info-room-creator').textContent = currentRoom.creator;
        
        const membersContainer = document.getElementById('info-room-members');
        const members = Rooms.getRoomMembers(currentRoom.id);
        
        membersContainer.innerHTML = members.map(member => `
            <span class="member-badge">
                <span class="avatar small" style="background-color: ${member.avatarColor}; width: 20px; height: 20px; font-size: 0.6rem;">
                    ${Utils.getInitials(member.username)}
                </span>
                ${Utils.escapeHtml(member.username)}
            </span>
        `).join('');
        
        this.showModal('room-info-modal');
    },
    
    /**
     * Show modal
     */
    showModal(modalId) {
        document.getElementById(modalId).classList.add('active');
    },
    
    /**
     * Close all modals
     */
    closeAllModals() {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('active');
        });
        document.getElementById('emoji-picker').classList.remove('active');
    }
};

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = App;
}