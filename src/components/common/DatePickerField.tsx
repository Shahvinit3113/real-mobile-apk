import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Icon } from './Icon';

interface DatePickerFieldProps {
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  placeholder?: string;
  accentColor?: string;
  allowClear?: boolean;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function parseYMD(str: string): Date | null {
  if (!str) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const dt = new Date(y, m, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return null;
  return dt;
}

function toYMD(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  accentColor = '#7C3AED',
  allowClear = false,
}) => {
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseYMD(value), [value]);
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [viewYear, setViewYear] = useState<number>(() => (selectedDate || today).getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => (selectedDate || today).getMonth());

  const openModal = () => {
    const base = selectedDate || today;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const calendarRows = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: Array<Array<number | null>> = [];
    for (let i = 0; i < cells.length; i += 7) {
      rows.push(cells.slice(i, i + 7));
    }
    return rows;
  }, [viewYear, viewMonth]);

  const formattedDisplay = selectedDate
    ? selectedDate.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const todayYMD = toYMD(today);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TouchableOpacity
        style={styles.trigger}
        activeOpacity={0.75}
        onPress={openModal}
      >
        <Icon name="calendar" size={16} color={selectedDate ? accentColor : '#94A3B8'} />
        <Text style={[styles.triggerText, !formattedDisplay && styles.placeholderText]}>
          {formattedDisplay || placeholder}
        </Text>
        <Icon name="chevron-down" size={16} color="#94A3B8" />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.dialog}>
            {/* Header */}
            <View style={styles.calHeader}>
              <TouchableOpacity style={styles.navBtn} onPress={goPrevMonth}>
                <Icon name="chevron-left" size={18} color="#0F172A" />
              </TouchableOpacity>

              <Text style={styles.monthYearText}>
                {MONTHS[viewMonth]} {viewYear}
              </Text>

              <TouchableOpacity style={styles.navBtn} onPress={goNextMonth}>
                <Icon name="chevron-right" size={18} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {/* Weekday labels */}
            <View style={styles.weekdaysRow}>
              {WEEKDAYS.map(w => (
                <Text key={w} style={styles.weekdayLabel}>
                  {w}
                </Text>
              ))}
            </View>

            {/* Days grid */}
            <View style={styles.daysGrid}>
              {calendarRows.map((row, rIdx) => (
                <View key={`row-${rIdx}`} style={styles.weekRow}>
                  {row.map((day, cIdx) => {
                    if (day === null) {
                      return <View key={`empty-${rIdx}-${cIdx}`} style={styles.dayCell} />;
                    }
                    const cellDate = new Date(viewYear, viewMonth, day);
                    const cellYMD = toYMD(cellDate);
                    const isSelected = selectedDate ? toYMD(selectedDate) === cellYMD : false;
                    const isToday = cellYMD === todayYMD;

                    return (
                      <TouchableOpacity
                        key={cellYMD}
                        style={[
                          styles.dayCell,
                          isToday && !isSelected && { borderColor: accentColor },
                          isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                        ]}
                        activeOpacity={0.7}
                        onPress={() => {
                          onChange(cellYMD);
                          setOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            isToday && !isSelected && { color: accentColor, fontWeight: '800' },
                            isSelected && styles.dayTextSelected,
                          ]}
                        >
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Footer */}
            <View style={styles.calFooter}>
              <TouchableOpacity
                style={styles.todayBtn}
                onPress={() => {
                  onChange(todayYMD);
                  setOpen(false);
                }}
              >
                <Text style={[styles.todayBtnText, { color: accentColor }]}>Today</Text>
              </TouchableOpacity>

              <View style={styles.footerRight}>
                {allowClear && value ? (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => {
                      onChange('');
                      setOpen(false);
                    }}
                  >
                    <Text style={styles.cancelBtnText}>Clear</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setOpen(false)}
                >
                  <Text style={styles.cancelBtnText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  triggerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  placeholderText: {
    color: '#94A3B8',
    fontWeight: '400',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    elevation: 6,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthYearText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  weekdaysRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  daysGrid: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dayCell: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  dayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  calFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  todayBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  footerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
});
