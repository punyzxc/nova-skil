import { source } from "@/data/novaskill";
import { calculateWorkforce, defaultWorkforce } from "./calculations";

function clockLabel(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

/** Baseline narrative labels use the same observations and model as the planner. */
export const reportBaseline = {
  staffing: calculateWorkforce(defaultWorkforce),
  sixShiftStaffing: calculateWorkforce({ ...defaultWorkforce, shiftsPerWeek: 6 }),
  scheduleLabel: `${defaultWorkforce.shiftsPerWeek}/${source.operations.departmentDays - defaultWorkforce.shiftsPerWeek}`,
  firstTouchLabel: `${Math.floor(source.operations.firstTouchMedianMinutes / 60)} ч ${source.operations.firstTouchMedianMinutes % 60} мин`,
  eveningWindowLabel: `${clockLabel(source.operations.eveningStart)}–${clockLabel(source.operations.eveningEnd)}`,
};

export const recommendationText = `Запустить пилот собственного отдела NovaSkill: ${reportBaseline.staffing.baseStaff} менеджеров при графике ${reportBaseline.scheduleLabel} и расширение до ${reportBaseline.staffing.recommendedStaff} с резервом ${defaultWorkforce.reservePercent}%. Обеспечить вечернее покрытие ${reportBaseline.eveningWindowLabel} и приоритет горячих заявок. На запусках сохранить возможность усиления подрядчиком. После пилота сравнить скорость первого касания, конверсию, загрузку и стоимость работы; данных для вывода о финансовой выгоде пока нет.`;
