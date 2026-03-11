/**
 * Room management module for the chat application
 */

const Rooms = {
    currentRoom: null,
    
    // Default rooms
    defaultRooms: [
        {
            id: 'general',
            name: 'General',
            description: 'General discussion for everyone',
            creator: 'System',
            createdAt: Date.now(),
            icon: 'fa-comments'
        },
        {
            id: 'random',
            name: 'Random',
            description: 'Random conversations and fun',
            creator: 'System',
            createdAt: Date.now(),
            icon: 'fa-random'
        },
        {
            id: 'tech',
            name: 'Tech Talk',
            description: 'Discuss technology and programming',
            creator: 'System',
            createdAt: Date.now(),
            icon: 'fa-code'
        }
    ],
    
    /**
     * Initialize rooms
     */
    init() {
        // Initialize default rooms if none exist
        let rooms = Utils.storage.get('chatRooms', null);
        if (!rooms) {
            rooms = {};
            this.defaultRooms.forEach(room => {
                rooms[room.id] = room;
            });
            Utils.storage.set('chatRooms', rooms);
        }
        
        // Initialize room members
        if (!Utils.storage.get('roomMembers')) {
            Utils.storage.set('roomMembers', {});
        }
        
        return this.getAllRooms();
    },
    
    /**
     * Get all rooms
     */
    getAllRooms() {
        return Utils.storage.get('chatRooms', {});
    },
    
    /**
     * Get room by ID
     */
    getRoom(roomId) {
        const rooms = this.getAllRooms();
        return rooms[roomId] || null;
    },
    
    /**
     * Create a new room
     */
    createRoom(name, description = '') {
        const validation = Utils.validateRoomName(name);
        if (!validation.valid) {
            return { success: false, error: validation.error };
        }
        
        const user = Auth.getCurrentUser();
        if (!user) {
            return { success: false, error: 'You must be logged in to create a room' };
        }
        
        const rooms = this.getAllRooms();
        
        // Check if room name already exists
        const exists = Object.values(rooms).some(
            room => room.name.toLowerCase() === name.trim().toLowerCase()
        );
        
        if (exists) {
            return { success: false, error: 'A room with this name already exists' };
        }
        
        // Create new room
        const room = {
            id: Utils.generateId(),
            name: name.trim(),
            description: description.trim(),
            creator: user.username,
            createdAt: Date.now(),
            icon: 'fa-hashtag'
        };
        
        rooms[room.id] = room;
        Utils.storage.set('chatRooms', rooms);
        
        // Broadcast room created
        ChatSync.broadcast({
            type: 'room_created',
            room: room
        });
        
        return { success: true, room: room };
    },
    
    /**
     * Join a room
     */
    joinRoom(roomId) {
        const user = Auth.getCurrentUser();
        if (!user) {
            return { success: false, error: 'You must be logged in to join a room' };
        }
        
        const room = this.getRoom(roomId);
        if (!room) {
            return { success: false, error: 'Room not found' };
        }
        
        // Leave current room first
        if (this.currentRoom) {
            this.leaveRoom();
        }
        
        // Add user to room members
        const roomMembers = Utils.storage.get('roomMembers', {});
        if (!roomMembers[roomId]) {
            roomMembers[roomId] = {};
        }
        roomMembers[roomId][user.id] = {
            ...user,
            joinedRoomAt: Date.now()
        };
        Utils.storage.set('roomMembers', roomMembers);
        
        this.currentRoom = room;
        
        // Broadcast user joined room
        ChatSync.broadcast({
            type: 'user_joined_room',
            roomId: roomId,
            user: user
        });
        
        return { success: true, room: room };
    },
    
    /**
     * Leave current room
     */
    leaveRoom() {
        const user = Auth.getCurrentUser();
        if (!user || !this.currentRoom) return;
        
        const roomId = this.currentRoom.id;
        
        // Remove user from room members
        const roomMembers = Utils.storage.get('roomMembers', {});
        if (roomMembers[roomId] && roomMembers[roomId][user.id]) {
            delete roomMembers[roomId][user.id];
            Utils.storage.set('roomMembers', roomMembers);
        }
        
        // Broadcast user left room
        ChatSync.broadcast({
            type: 'user_left_room',
            roomId: roomId,
            user: user
        });
        
        this.currentRoom = null;
    },
    
    /**
     * Get members in a room
     */
    getRoomMembers(roomId) {
        const roomMembers = Utils.storage.get('roomMembers', {});
        const members = roomMembers[roomId] || {};
        
        // Cross-reference with online users to filter out offline users
        const onlineUsers = Auth.getOnlineUsers();
        const onlineUserIds = new Set(onlineUsers.map(u => u.id));
        
        return Object.values(members).filter(member => onlineUserIds.has(member.id));
    },
    
    /**
     * Get current room
     */
    getCurrentRoom() {
        return this.currentRoom;
    },
    
    /**
     * Delete a room (only creator can delete)
     */
    deleteRoom(roomId) {
        const user = Auth.getCurrentUser();
        const room = this.getRoom(roomId);
        
        if (!room) {
            return { success: false, error: 'Room not found' };
        }
        
        if (room.creator !== user.username && room.creator !== 'System') {
            return { success: false, error: 'Only the room creator can delete this room' };
        }
        
        const rooms = this.getAllRooms();
        delete rooms[roomId];
        Utils.storage.set('chatRooms', rooms);
        
        // Delete room messages
        const allMessages = Utils.storage.get('chatMessages', {});
        delete allMessages[roomId];
        Utils.storage.set('chatMessages', allMessages);
        
        // Delete room members
        const roomMembers = Utils.storage.get('roomMembers', {});
        delete roomMembers[roomId];
        Utils.storage.set('roomMembers', roomMembers);
        
        // Broadcast room deleted
        ChatSync.broadcast({
            type: 'room_deleted',
            roomId: roomId
        });
        
        return { success: true };
    }
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Rooms;
}