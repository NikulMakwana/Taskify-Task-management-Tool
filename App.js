import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  ScrollView, 
  TextInput, 
  Pressable,
  Alert,
  Modal,
  Platform,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
  ToastAndroid,
  Vibration,
  AppState
} from 'react-native';


import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';


const COLORS = {
  PRIMARY: '#7C3AED',
  SECONDARY: '#06B6D4',
  ACCENT: '#F59E0B',
  SUCCESS: '#10B981',
  ERROR: '#EF4444',
  WARNING: '#F59E0B',
  BACKGROUND: '#F8FAFC',
  SURFACE: '#FFFFFF',
  TEXT: '#1E293B',
  TEXT_SECONDARY: '#64748B',
  BORDER: '#E2E8F0',
  LIGHT_GRAY: '#F1F5F9',
};

const PRIORITY_CONFIG = {
  high: { label: 'High', color: '#EF4444', icon: '🔥' },
  medium: { label: 'Medium', color: '#F59E0B', icon: '⚡' },
  low: { label: 'Low', color: '#10B981', icon: '🌱' },
};

const CATEGORY_CONFIG = {
  work: { label: 'Work', color: '#3B82F6', icon: '💼' },
  personal: { label: 'Personal', color: '#8B5CF6', icon: '👤' },
  shopping: { label: 'Shopping', color: '#06B6D4', icon: '🛒' },
  health: { label: 'Health', color: '#EF4444', icon: '❤️' },
  study: { label: 'Study', color: '#10B981', icon: '📚' },
  travel: { label: 'Travel', color: '#F59E0B', icon: '✈️' },
};

const INITIAL_TASKS = [];

const formatDateTime = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === now.toDateString()) {
    return `Today • ${date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    })}`;
  } else if (date.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow • ${date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    })}`;
  } else {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }
};

const isOverdue = (dueDate, completed) => {
  if (!dueDate || completed) return false;
  return new Date(dueDate) < new Date();
};

const generateId = () => {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
};

const showMobileNotification = (title, message) => {
  Alert.alert(title, message);
  if (Platform.OS === 'android') {
    Vibration.vibrate(300);
  }
};

const useTaskManager = (initialTasks = []) => {
  const [tasks, setTasks] = useState(initialTasks);
  const [filter, setFilter] = useState('all');
  const notificationCooldownRef = useRef({});
  const appStateRef = useRef(AppState.currentState);

  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      appStateRef.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const checkNotifications = () => {
      const now = new Date();
      const currentTime = now.getTime();
      
      tasks.forEach(task => {
        if (task.reminder && !task.completed && task.dueDate) {
          const dueDate = new Date(task.dueDate);
          const timeDiff = dueDate.getTime() - currentTime;
          const hoursDiff = timeDiff / (1000 * 60 * 60);
          const taskId = task.id;
          const lastNotified = notificationCooldownRef.current[taskId] || 0;
          
          if (hoursDiff > 0 && hoursDiff <= 1) {
            if (currentTime - lastNotified > 300000) {
              showMobileNotification('Task Due Soon', `"${task.title}" is due in less than 1 hour!`);
              notificationCooldownRef.current[taskId] = currentTime;
            }
          }
          
          if (isOverdue(task.dueDate, task.completed)) {
            if (currentTime - lastNotified > 1800000) {
              showMobileNotification('Task Overdue', `"${task.title}" is now overdue!`);
              notificationCooldownRef.current[taskId] = currentTime;
            }
          }
        }
      });
    };

    checkNotifications();
    
    const interval = setInterval(() => {
      if (appStateRef.current === 'active') {
        checkNotifications();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [tasks]);

  const addTask = useCallback((taskData) => {
    const newTask = {
      id: generateId(),
      ...taskData,
      createdAt: new Date().toISOString(),
    };
    setTasks(prev => [newTask, ...prev]);
    
    showMobileNotification('Task Added', `"${newTask.title}" has been added to your tasks!`);
    
    return newTask;
  }, []);

  const updateTask = useCallback((taskId, updates) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    ));
  }, []);

  const deleteTask = useCallback((taskId) => {
    setTasks(prev => prev.filter(task => task.id !== taskId));
  }, []);

  const deleteCompletedTasks = useCallback(() => {
    setTasks(prev => prev.filter(task => !task.completed));
  }, []);

  const toggleTaskCompletion = useCallback((taskId) => {
    setTasks(prev => prev.map(task => {
      if (task.id === taskId) {
        const updatedTask = { ...task, completed: !task.completed };
        
        if (updatedTask.completed) {
          showMobileNotification('Task Completed', `"${updatedTask.title}" has been completed! 🎉`);
        }
        
        return updatedTask;
      }
      return task;
    }));
  }, []);

  const toggleTaskReminder = useCallback((taskId) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, reminder: !task.reminder } : task
    ));
  }, []);

  const getFilteredTasks = useCallback((searchQuery = '', currentFilter = filter) => {
    let filtered = tasks;
    
    switch(currentFilter) {
      case 'active':
        filtered = filtered.filter(task => !task.completed);
        break;
      case 'completed':
        filtered = filtered.filter(task => task.completed);
        break;
      case 'overdue':
        filtered = filtered.filter(task => isOverdue(task.dueDate, task.completed));
        break;
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(task =>
        task.title.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query) ||
        task.category.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [tasks, filter]);

  const getStats = useCallback(() => {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const active = total - completed;
    const overdue = tasks.filter(task => isOverdue(task.dueDate, task.completed)).length;
    const withReminders = tasks.filter(task => task.reminder && !task.completed).length;

    return { total, completed, active, overdue, withReminders };
  }, [tasks]);

  return {
    tasks,
    filter,
    setFilter,
    addTask,
    updateTask,
    deleteTask,
    deleteCompletedTasks,
    toggleTaskCompletion,
    toggleTaskReminder,
    getFilteredTasks,
    getStats,
  };
};

const PriorityBadge = ({ priority, compact = false }) => (
  <View style={[
    styles.priorityBadge,
    { backgroundColor: PRIORITY_CONFIG[priority].color + '20' },
    compact && styles.compactBadge
  ]}>
    <Text style={[styles.badgeText, { color: PRIORITY_CONFIG[priority].color }]}>
      {compact ? PRIORITY_CONFIG[priority].icon : PRIORITY_CONFIG[priority].label}
    </Text>
  </View>
);

const TaskCard = ({ 
  task, 
  onToggle, 
  onToggleReminder, 
  onDelete 
}) => {
  const overdue = isOverdue(task.dueDate, task.completed);

  return (
    <Pressable
      style={[
        styles.taskCard,
        { 
          borderLeftColor: PRIORITY_CONFIG[task.priority].color,
          backgroundColor: task.completed ? COLORS.LIGHT_GRAY : COLORS.SURFACE,
        },
        overdue && styles.overdueTask
      ]}
      onPress={() => onToggle(task.id)}
      onLongPress={() => onDelete(task.id)}
    >
      <View style={styles.taskContent}>
        <View style={styles.taskHeader}>
          <View style={styles.taskInfo}>
            <View style={styles.taskTitleRow}>
              <Pressable
                style={[
                  styles.checkbox,
                  task.completed && { 
                    backgroundColor: PRIORITY_CONFIG[task.priority].color,
                    borderColor: PRIORITY_CONFIG[task.priority].color
                  }
                ]}
                onPress={() => onToggle(task.id)}
              >
                {task.completed && <Text style={styles.checkmark}>✓</Text>}
              </Pressable>
              <Text
                style={[
                  styles.taskTitle,
                  task.completed && styles.completedTask
                ]}
                numberOfLines={2}
              >
                {task.title}
              </Text>
            </View>
            {task.description ? (
              <Text style={styles.taskDescription} numberOfLines={2}>
                {task.description}
              </Text>
            ) : null}
          </View>
          
          <Pressable
            style={[
              styles.reminderButton,
              task.reminder && { backgroundColor: COLORS.PRIMARY + '20' }
            ]}
            onPress={() => onToggleReminder(task.id)}
          >
            <Text style={[
              styles.reminderIcon,
              { color: task.reminder ? COLORS.PRIMARY : COLORS.TEXT_SECONDARY }
            ]}>
              {task.reminder ? '🔔' : '🔕'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.taskMeta}>
          <View style={styles.tagsContainer}>
            <View style={styles.categoryContainer}>
              <View style={[
                styles.categoryPill,
                { backgroundColor: CATEGORY_CONFIG[task.category].color + '20' }
              ]}>
                <Text style={[
                  styles.categoryPillText,
                  { color: CATEGORY_CONFIG[task.category].color }
                ]}>
                  {CATEGORY_CONFIG[task.category].icon} {CATEGORY_CONFIG[task.category].label}
                </Text>
              </View>
            </View>
            <PriorityBadge priority={task.priority} />
          </View>
          
          <View style={styles.timeContainer}>
            <Text style={[
              styles.dueDate,
              overdue && styles.overdueText,
              task.completed && styles.completedTask
            ]}>
              {formatDateTime(task.dueDate)}
            </Text>
            {overdue && !task.completed && (
              <Text style={styles.overdueBadge}>⏰ OVERDUE</Text>
            )}
          </View>
        </View>

        {task.completed && (
          <View style={styles.completedOverlay}>
            <Text style={styles.completedText}>✅ COMPLETED</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
};

const AddTaskModal = ({ 
  visible, 
  onClose, 
  onAddTask 
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [priority, setPriority] = useState('medium');
  const [category, setCategory] = useState('personal');
  const [enableReminder, setEnableReminder] = useState(true);

  useEffect(() => {
    if (visible) {
      const tomorrow = new Date(Date.now() + 86400000);
      const formattedDate = tomorrow.toISOString().split('T')[0];
      setDateInput(formattedDate);
      setTimeInput('09:00');
    }
  }, [visible]);

  const handleSubmit = () => {
    if (!title.trim()) {
      Alert.alert('Required', 'Please enter a task title');
      return;
    }

    let dueDate;
    const now = new Date();
    
    if (dateInput) {
      const dateParts = dateInput.split('-');
      if (dateParts.length === 3) {
        const year = parseInt(dateParts[0]);
        const month = parseInt(dateParts[1]) - 1;
        const day = parseInt(dateParts[2]);
        dueDate = new Date(year, month, day);
        
        if (timeInput) {
          const timeParts = timeInput.split(':');
          if (timeParts.length >= 2) {
            const hours = parseInt(timeParts[0]) || 23;
            const minutes = parseInt(timeParts[1]) || 59;
            dueDate.setHours(hours, minutes, 0, 0);
          } else {
            dueDate.setHours(23, 59, 0, 0);
          }
        } else {
          dueDate.setHours(23, 59, 0, 0);
        }
        
        if (isNaN(dueDate.getTime())) {
          Alert.alert('Invalid Date', 'Please enter a valid date');
          return;
        }
        
        if (dueDate < now) {
          Alert.alert('Invalid Date', 'Due date cannot be in the past');
          return;
        }
      } else {
        Alert.alert('Invalid Format', 'Please use YYYY-MM-DD format');
        return;
      }
    } else {
      dueDate = new Date(Date.now() + 86400000);
      dueDate.setHours(23, 59, 0, 0);
    }

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      dueDate: dueDate.toISOString(),
      priority,
      category,
      reminder: enableReminder,
      completed: false,
    });

    setTitle('');
    setDescription('');
    setDateInput('');
    setTimeInput('');
    onClose();
  };

  const renderDateInput = () => {
    if (Platform.OS === 'web') {
      return (
        <View style={styles.dateTimeRow}>
          <View style={styles.dateTimeGroup}>
            <Text style={styles.label}>Date</Text>
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              style={styles.webDateInput}
              min={new Date().toISOString().split('T')[0]}
            />
          </View>
          <View style={styles.dateTimeGroup}>
            <Text style={styles.label}>Time</Text>
            <input
              type="time"
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              style={styles.webTimeInput}
            />
          </View>
        </View>
      );
    }

    return (
      <>
        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., 2024-12-25"
          value={dateInput}
          onChangeText={setDateInput}
          keyboardType="numbers-and-punctuation"
        />
        
        <Text style={styles.label}>Time (HH:MM)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g., 14:30"
          value={timeInput}
          onChangeText={setTimeInput}
          keyboardType="numbers-and-punctuation"
        />
      </>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Create New Task</Text>
                <Pressable onPress={onClose} style={styles.closeButton}>
                  <Text style={styles.closeButtonText}>✕</Text>
                </Pressable>
              </View>

              <Text style={styles.label}>Task Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="What needs to be done?"
                value={title}
                onChangeText={setTitle}
                autoFocus
                returnKeyType="next"
              />

              <Text style={styles.label}>Description (optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Add more details..."
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
              />

              {renderDateInput()}

              <Text style={styles.label}>Priority</Text>
              <View style={styles.optionsContainer}>
                {Object.entries(PRIORITY_CONFIG).map(([key, config]) => (
                  <Pressable
                    key={key}
                    style={[
                      styles.optionButton,
                      priority === key && [
                        styles.optionButtonSelected,
                        { backgroundColor: config.color }
                      ]
                    ]}
                    onPress={() => setPriority(key)}
                  >
                    <Text style={[
                      styles.optionText,
                      priority === key && styles.optionTextSelected
                    ]}>
                      {config.icon} {config.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryGrid}>
                {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                  <Pressable
                    key={key}
                    style={[
                      styles.categoryOption,
                      category === key && [
                        styles.categoryOptionSelected,
                        { borderColor: config.color }
                      ]
                    ]}
                    onPress={() => setCategory(key)}
                  >
                    <Text style={[
                      styles.categoryIcon,
                      { color: category === key ? config.color : COLORS.TEXT_SECONDARY }
                    ]}>
                      {config.icon}
                    </Text>
                    <Text style={[
                      styles.categoryLabelText,
                      { color: category === key ? config.color : COLORS.TEXT }
                    ]}>
                      {config.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.reminderOption}>
                <Pressable
                  style={styles.reminderToggle}
                  onPress={() => setEnableReminder(!enableReminder)}
                >
                  <View style={[
                    styles.toggleCircle,
                    enableReminder && [styles.toggleCircleActive, { backgroundColor: COLORS.PRIMARY }]
                  ]}>
                    {enableReminder && <Text style={styles.toggleCheck}>✓</Text>}
                  </View>
                  <Text style={styles.reminderLabel}>Enable Notifications</Text>
                </Pressable>
                <Text style={[styles.reminderIcon, { color: enableReminder ? COLORS.PRIMARY : COLORS.TEXT_SECONDARY }]}>
                  {enableReminder ? '🔔' : '🔕'}
                </Text>
              </View>

              <View style={styles.modalActions}>
                <Pressable 
                  style={[styles.secondaryButton, { borderColor: COLORS.BORDER }]}
                  onPress={onClose}
                >
                  <Text style={[styles.secondaryButtonText, { color: COLORS.TEXT_SECONDARY }]}>
                    Cancel
                  </Text>
                </Pressable>
                <Pressable 
                  style={[styles.primaryButton, { backgroundColor: COLORS.PRIMARY }]}
                  onPress={handleSubmit}
                >
                  <Text style={styles.primaryButtonText}>
                    🎯 Create Task
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const App = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  
  const taskManager = useTaskManager(INITIAL_TASKS);
  const stats = taskManager.getStats();
  const filteredTasks = taskManager.getFilteredTasks(searchQuery);

  const handleDeleteTask = (taskId) => {
    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this task?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => taskManager.deleteTask(taskId),
        },
      ]
    );
  };

  const handleAddTask = (taskData) => {
    const newTask = taskManager.addTask(taskData);
    Alert.alert('Success', `Task "${newTask.title}" added successfully! 🎉`);
  };

  const handleDeleteCompleted = () => {
    if (stats.completed === 0) {
      Alert.alert('No Completed Tasks', 'There are no completed tasks to delete.');
      return;
    }
    
    Alert.alert(
      'Delete Completed Tasks',
      `Are you sure you want to delete ${stats.completed} completed task(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            taskManager.deleteCompletedTasks();
            Alert.alert('Success', `Deleted ${stats.completed} completed task(s)!`);
          },
        },
      ]
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <Text style={styles.title}>🎯 Taskify</Text>
        <Text style={styles.subtitle}>Organize your Task, with one App</Text>
        <View style={styles.headerStats}>
          <View style={styles.headerStat}>
            <Text style={styles.headerStatNumber}>{stats.total}</Text>
            <Text style={styles.headerStatLabel}>Total</Text>
          </View>
          <View style={styles.headerStat}>
            <Text style={styles.headerStatNumber}>{stats.active}</Text>
            <Text style={styles.headerStatLabel}>Active</Text>
          </View>
          <View style={styles.headerStat}>
            <Text style={styles.headerStatNumber}>{stats.overdue}</Text>
            <Text style={styles.headerStatLabel}>Overdue</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderFilterTabs = () => (
    <View style={styles.filterTabs}>
      {['all', 'active', 'completed', 'overdue'].map((filterType) => (
        <Pressable
          key={filterType}
          style={[
            styles.filterTab,
            taskManager.filter === filterType && [
              styles.filterTabActive,
              { backgroundColor: COLORS.PRIMARY }
            ]
          ]}
          onPress={() => taskManager.setFilter(filterType)}
        >
          <Text style={[
            styles.filterTabText,
            taskManager.filter === filterType && styles.filterTabTextActive
          ]}>
            {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateEmoji}>
        {searchQuery ? '🔍' : '📝'}
      </Text>
      <Text style={styles.emptyStateTitle}>
        {searchQuery ? 'No tasks found!' : 'No tasks yet!'}
      </Text>
      <Text style={styles.emptyStateText}>
        {searchQuery 
          ? 'Try a different search term or create a new task'
          : 'Get started by creating your first task'}
      </Text>
      <Pressable 
        style={[styles.emptyStateButton, { backgroundColor: COLORS.PRIMARY }]}
        onPress={() => setShowAddModal(true)}
      >
        <Text style={styles.emptyStateButtonText}>+ Start to add your Task</Text>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: COLORS.BACKGROUND }]}>
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {renderHeader()}

        <View style={styles.mainContent}>
          <View style={styles.quickActions}>
            <Pressable 
              style={[styles.primaryAction, { backgroundColor: COLORS.PRIMARY }]}
              onPress={() => setShowAddModal(true)}
            >
              <Text style={styles.primaryActionText}>+ New Task</Text>
            </Pressable>
            <Pressable 
              style={[styles.secondaryAction, { borderColor: COLORS.ERROR }]}
              onPress={handleDeleteCompleted}
            >
              <Text style={[styles.secondaryActionText, { color: COLORS.ERROR }]}>
                🗑️ Clear Completed ({stats.completed})
              </Text>
            </Pressable>
          </View>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="🔍 Search tasks..."
              placeholderTextColor={COLORS.TEXT_SECONDARY}
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          {renderFilterTabs()}

          <View style={styles.tasksSection}>
            <Text style={styles.sectionTitle}>
              {taskManager.filter.charAt(0).toUpperCase() + taskManager.filter.slice(1)} Tasks 
              {filteredTasks.length > 0 && ` (${filteredTasks.length})`}
            </Text>

            {filteredTasks.length === 0 ? (
              renderEmptyState()
            ) : (
              filteredTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggle={taskManager.toggleTaskCompletion}
                  onToggleReminder={taskManager.toggleTaskReminder}
                  onDelete={handleDeleteTask}
                />
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {Platform.OS !== 'web' && (
        <Pressable
          style={[styles.fab, { backgroundColor: COLORS.PRIMARY }]}
          onPress={() => setShowAddModal(true)}
        >
          <Text style={styles.fabText}>+</Text>
        </Pressable>
      )}

      <AddTaskModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAddTask={handleAddTask}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  content: { paddingBottom: 100 },
  header: {
    backgroundColor: COLORS.PRIMARY,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerContent: { alignItems: 'center' },
  title: {
    fontSize: 42,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    marginBottom: 20,
  },
  headerStats: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 30,
  },
  headerStat: { alignItems: 'center' },
  headerStatNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
  },
  headerStatLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
  },
  mainContent: { padding: 20 },
  quickActions: { 
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16 
  },
  primaryAction: {
    flex: 2,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: COLORS.PRIMARY,
  },
  primaryActionText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryAction: {
    flex: 1,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.ERROR,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    color: COLORS.ERROR,
  },
  searchContainer: { marginBottom: 16 },
  searchInput: {
    backgroundColor: 'white',
    padding: 18,
    borderRadius: 16,
    fontSize: 16,
    color: COLORS.TEXT,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  filterTabs: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 8,
  },
  filterTab: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.LIGHT_GRAY,
    alignItems: 'center',
  },
  filterTabActive: {
    backgroundColor: COLORS.PRIMARY,
  },
  filterTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.TEXT_SECONDARY,
  },
  filterTabTextActive: {
    color: 'white',
    fontWeight: 'bold',
  },
  tasksSection: { marginTop: 8 },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.TEXT,
    marginBottom: 16,
  },
  taskCard: {
    backgroundColor: COLORS.SURFACE,
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    borderLeftWidth: 6,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  overdueTask: {
    backgroundColor: '#FEF2F2',
    borderLeftColor: COLORS.ERROR,
  },
  taskContent: { flex: 1 },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  taskInfo: { flex: 1, marginRight: 12 },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.TEXT,
    marginBottom: 6,
    flex: 1,
    marginLeft: 12,
  },
  completedTask: {
    textDecorationLine: 'line-through',
    color: COLORS.TEXT_SECONDARY,
  },
  taskDescription: {
    fontSize: 14,
    color: COLORS.TEXT_SECONDARY,
    lineHeight: 20,
    marginLeft: 36,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.BORDER,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkmark: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  reminderButton: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.LIGHT_GRAY,
  },
  reminderIcon: { fontSize: 18 },
  taskMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  tagsContainer: {
    flexDirection: 'column',
    flex: 1,
    gap: 8,
  },
  categoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  priorityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  compactBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  timeContainer: { alignItems: 'flex-end' },
  dueDate: {
    fontSize: 13,
    color: COLORS.TEXT_SECONDARY,
    textAlign: 'right',
    fontWeight: '500',
  },
  overdueText: {
    color: COLORS.ERROR,
    fontWeight: 'bold',
  },
  overdueBadge: {
    fontSize: 10,
    color: COLORS.ERROR,
    fontWeight: 'bold',
    marginTop: 4,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  completedOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: COLORS.SUCCESS,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 12,
  },
  completedText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  emptyState: {
    backgroundColor: 'white',
    padding: 50,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  emptyStateEmoji: { fontSize: 48, marginBottom: 16 },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.TEXT,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  emptyStateButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.PRIMARY,
  },
  emptyStateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.TEXT,
  },
  closeButton: { padding: 5 },
  closeButtonText: { fontSize: 24, color: COLORS.TEXT_SECONDARY },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.TEXT,
    marginBottom: 8,
    marginTop: 20,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 2,
    borderColor: COLORS.BORDER,
    borderRadius: 16,
    padding: 18,
    fontSize: 16,
    color: COLORS.TEXT,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateTimeGroup: {
    flex: 1,
  },
  webDateInput: {
    width: '100%',
    padding: 16,
    border: `2px solid ${COLORS.BORDER}`,
    borderRadius: 16,
    backgroundColor: '#F9FAFB',
    fontSize: 16,
    fontFamily: 'inherit',
  },
  webTimeInput: {
    width: '100%',
    padding: 16,
    border: `2px solid ${COLORS.BORDER}`,
    borderRadius: 16,
    backgroundColor: '#F9FAFB',
    fontSize: 16,
    fontFamily: 'inherit',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    flex: 1,
    minWidth: 80,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionButtonSelected: {
    borderColor: 'transparent',
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.TEXT_SECONDARY,
  },
  optionTextSelected: {
    color: 'white',
    fontWeight: 'bold',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  categoryOption: {
    width: '31%',
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F9FAFB',
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryOptionSelected: {
    backgroundColor: '#F8FAFC',
  },
  categoryIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  categoryLabelText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  reminderOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    padding: 20,
    borderRadius: 16,
    marginVertical: 20,
    borderWidth: 1,
    borderColor: COLORS.BORDER,
  },
  reminderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.BORDER,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleCircleActive: {
    borderColor: COLORS.PRIMARY,
  },
  toggleCheck: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  reminderLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.TEXT,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  primaryButton: {
    flex: 2,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: COLORS.PRIMARY,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryButton: {
    flex: 1,
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.BORDER,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.TEXT_SECONDARY,
  },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.PRIMARY,
  },
  fabText: {
    color: 'white',
    fontSize: 28,
    fontWeight: 'bold',
  },
});

export default App;