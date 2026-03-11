/**
 * Authentication module for the chat application
 */

const Auth = {
    currentUser: null,
    
    /**
     * Initialize authentication
     */
    init() {
        // Check for existing session
        const savedUser = Utils.storage.get('chatUser');
        if (savedUser) {
            this.currentUser = savedUser;
            return true;
        }
        return false;
    },
    
    /**
     * Login user with username
     */
    login(username, avatarColor) {
        const validation = Utils.validateUsername(username);
        if (!validation.valid) {
            return { success: false, error: validation.error };
        }
        
        const trimmedUsername = username.trim();
        
        // Check if username is already taken
        if (this.isUsernameTaken(trimmedUsername)) {
            return { success: false, error: 'Username is already in use' };
        }
        
        // Create user object
        this.currentUser = {
            id: Utils.generateId(),
            username: trimmedUsername,
            avatarColor: avatarColor || '#6366f1',
            joinedAt: Date.now()
        };
        
        // Save to storage
        Utils.storage.set('chatUser', this.currentUser);
        
        // Register user as online
        this.registerOnline();
        
        return { success: true, user: this.currentUser };
    },
    
    /**
     * Logout user
     */
    logout() {
        if (this.currentUser) {
            this.unregisterOnline();
            this.currentUser = null;
            Utils.storage.remove('chatUser');
        }
    },
    
    /**
     * Check if username is taken
     */
    isUsernameTaken(username) {
        const onlineUsers = Utils.storage.get('onlineUsers', {});
        const lowerUsername = username.toLowerCase();
        
        return Object.values(onlineUsers).some(
            user => user.username.toLowerCase() === lowerUsername
        );
    },
    
    /**
     * Register user as online
     */
    registerOnline() {
        if (!this.currentUser) return;
        
        const onlineUsers = Utils.storage.get('onlineUsers', {});
        onlineUsers[this.currentUser.id] = {
            ...this.currentUser,
            lastSeen: Date.now()
        };
        Utils.storage.set('onlineUsers', onlineUsers);
        
        // Broadcast user joined
        ChatSync.broadcast({
            type: 'user_joined',
            user: this.currentUser
        });
        
        // Update last seen periodically
        this.heartbeatInterval = setInterval(() => {
            this.updateLastSeen();
        }, 5000);
        
        // Handle page unload
        window.addEventListener('beforeunload', () => {
            this.unregisterOnline();
        });
    },
    
    /**
     * Unregister user (set offline)
     */
    unregisterOnline() {
        if (!this.currentUser) return;
        
        const onlineUsers = Utils.storage.get('onlineUsers', {});
        delete onlineUsers[this.currentUser.id];
        Utils.storage.set('onlineUsers', onlineUsers);
        
        // Broadcast user left
        ChatSync.broadcast({
            type: 'user_left',
            user: this.currentUser
        });
        
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
        }
    },
    
    /**
     * Update last seen timestamp
     */
    updateLastSeen() {
        if (!this.currentUser) return;
        
        const onlineUsers = Utils.storage.get('onlineUsers', {});
        if (onlineUsers[this.currentUser.id]) {
            onlineUsers[this.currentUser.id].lastSeen = Date.now();
            Utils.storage.set('onlineUsers', onlineUsers);
        }
    },
    
    /**
     * Get all online users
     */
    getOnlineUsers() {
        const onlineUsers = Utils.storage.get('onlineUsers', {});
        const now = Date.now();
        const timeout = 15000; // 15 seconds timeout
        
        // Filter out users who haven't updated in a while
        const activeUsers = {};
        Object.entries(onlineUsers).forEach(([id, user]) => {
            if (now - user.lastSeen < timeout) {
                activeUsers[id] = user;
            }
        });
        
        // Update storage if any users were removed
        if (Object.keys(activeUsers).length !== Object.keys(onlineUsers).length) {
            Utils.storage.set('onlineUsers', activeUsers);
        }
        
        return Object.values(activeUsers);
    },
    
    /**
     * Get current user
     */
    getCurrentUser() {
        return this.currentUser;
    },
    
    /**
     * Check if user is logged in
     */
    isLoggedIn() {
        return this.currentUser !== null;
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Auth;
}