import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceArea
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle,
  Activity,
  Zap,
  TrendingDown,
  ClipboardCheck,
  X,
  AlertCircle,
  Settings
} from 'lucide-react';

// 타입 정의
interface HourlyData {
  hour: number;
  day: number;
  timestamp: string;
  displayTime: string;
  actual: number;
  predicted: number;
  isWeekend: boolean;
  isAfterEvent: boolean;
}

interface AnomalyEvent {
  type: 'warning' | 'critical';
  message: string;
  dropRate: number;
  timestamp: string;
}

type EventType = 'none' | 'voltage_loss' | 'current_error';

// 부하 패턴 생성 함수 (평일/주말 구분)
const generateBaseLoadPattern = (hour: number, isWeekend: boolean): number => {
  // 기본 부하 패턴 (kW)
  const baseLoad = 150; // 기저 부하

  if (isWeekend) {
    // 주말 패턴: 전체적으로 낮고 피크 시간이 늦음
    if (hour >= 0 && hour < 7) return baseLoad + Math.random() * 20;
    if (hour >= 7 && hour < 10) return baseLoad + 30 + Math.random() * 30;
    if (hour >= 10 && hour < 14) return baseLoad + 60 + Math.random() * 40;
    if (hour >= 14 && hour < 18) return baseLoad + 80 + Math.random() * 50;
    if (hour >= 18 && hour < 22) return baseLoad + 100 + Math.random() * 60;
    return baseLoad + 40 + Math.random() * 30;
  } else {
    // 평일 패턴: 사업장 운영 시간에 높은 부하
    if (hour >= 0 && hour < 6) return baseLoad + Math.random() * 20;
    if (hour >= 6 && hour < 9) return baseLoad + 80 + Math.random() * 40;
    if (hour >= 9 && hour < 12) return baseLoad + 180 + Math.random() * 50;
    if (hour >= 12 && hour < 14) return baseLoad + 140 + Math.random() * 40;
    if (hour >= 14 && hour < 18) return baseLoad + 200 + Math.random() * 60;
    if (hour >= 18 && hour < 21) return baseLoad + 120 + Math.random() * 50;
    return baseLoad + 50 + Math.random() * 30;
  }
};

// 14일간의 시간별 데이터 생성
const generateInitialData = (): HourlyData[] => {
  const data: HourlyData[] = [];
  const startDate = new Date('2024-01-08'); // 월요일 시작

  for (let day = 0; day < 14; day++) {
    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + day);
    const dayOfWeek = currentDate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isAfterEvent = day >= 7;

    for (let hour = 0; hour < 24; hour++) {
      const baseLoad = generateBaseLoadPattern(hour, isWeekend);

      data.push({
        hour,
        day,
        timestamp: `Day${day + 1} ${hour.toString().padStart(2, '0')}:00`,
        displayTime: `${day + 1}일 ${hour.toString().padStart(2, '0')}시`,
        actual: Math.round(baseLoad * 10) / 10,
        predicted: Math.round(baseLoad * 10) / 10,
        isWeekend,
        isAfterEvent
      });
    }
  }

  return data;
};

// AI 예측 알고리즘: 이벤트 발생 전 7일 패턴 학습
const calculatePredictions = (data: HourlyData[]): HourlyData[] => {
  return data.map((item, index) => {
    if (!item.isAfterEvent) {
      // 이벤트 발생 전: 실제값 = 예측값
      return { ...item, predicted: item.actual };
    }

    // 이벤트 발생 후: 7일 전 같은 시간대의 평균값으로 예측
    const sameDayType = data.filter(
      d => !d.isAfterEvent && d.hour === item.hour && d.isWeekend === item.isWeekend
    );

    if (sameDayType.length > 0) {
      const avgLoad = sameDayType.reduce((sum, d) => sum + d.actual, 0) / sameDayType.length;
      // 약간의 변동 추가
      const predicted = avgLoad * (0.97 + Math.random() * 0.06);
      return { ...item, predicted: Math.round(predicted * 10) / 10 };
    }

    return item;
  });
};

// 이벤트 적용 함수
const applyEvent = (
  data: HourlyData[],
  eventType: EventType,
  eventStartIndex: number
): HourlyData[] => {
  return data.map((item, index) => {
    if (!item.isAfterEvent) return item;

    const hoursAfterEvent = index - eventStartIndex;

    if (eventType === 'none') {
      // 정상 복구: 예측값과 비슷하게 복원 (±2%)
      const variance = 0.98 + Math.random() * 0.04;
      return {
        ...item,
        actual: Math.round(item.predicted * variance * 10) / 10
      };
    }

    if (eventType === 'voltage_loss') {
      // 전압 결상 (PT 이상): 점진적으로 33% 정도 감소 (1상 손실)
      const dropFactor = Math.min(0.33, hoursAfterEvent * 0.02);
      const randomVariance = 0.95 + Math.random() * 0.1;
      return {
        ...item,
        actual: Math.round(item.predicted * (1 - dropFactor) * randomVariance * 10) / 10
      };
    }

    if (eventType === 'current_error') {
      // 전류 오결선 (CT 이상): 급격하게 15-25% 감소
      const baseDrop = 0.18 + Math.random() * 0.07;
      const randomVariance = 0.95 + Math.random() * 0.1;
      return {
        ...item,
        actual: Math.round(item.predicted * (1 - baseDrop) * randomVariance * 10) / 10
      };
    }

    return item;
  });
};

// 차트용 데이터 집계 (매 6시간 단위로 표시)
const aggregateDataForChart = (data: HourlyData[]): HourlyData[] => {
  return data.filter((_, index) => index % 6 === 0);
};

// 메인 대시보드 컴포넌트
const AMIDashboard = () => {
  const [eventType, setEventType] = useState<EventType>('none');
  const [showModal, setShowModal] = useState(false);
  const [anomalies, setAnomalies] = useState<AnomalyEvent[]>([]);

  // 기본 데이터 생성 (초기 1회만)
  const baseData = useMemo(() => generateInitialData(), []);

  // 예측값 계산
  const dataWithPredictions = useMemo(() => calculatePredictions(baseData), [baseData]);

  // 이벤트 적용된 데이터
  const eventStartIndex = useMemo(
    () => dataWithPredictions.findIndex(d => d.isAfterEvent),
    [dataWithPredictions]
  );

  const currentData = useMemo(
    () => applyEvent(dataWithPredictions, eventType, eventStartIndex),
    [dataWithPredictions, eventType, eventStartIndex]
  );

  // 차트 데이터
  const chartData = useMemo(() => aggregateDataForChart(currentData), [currentData]);

  // 이상 감지 분석
  const analysisResult = useMemo(() => {
    const afterEventData = currentData.filter(d => d.isAfterEvent);

    if (afterEventData.length === 0) {
      return { avgDropRate: 0, maxDropRate: 0, warningCount: 0, criticalCount: 0 };
    }

    let warningCount = 0;
    let criticalCount = 0;
    let totalDropRate = 0;
    let maxDropRate = 0;

    afterEventData.forEach(item => {
      if (item.predicted > 0) {
        const dropRate = ((item.predicted - item.actual) / item.predicted) * 100;
        totalDropRate += dropRate;
        maxDropRate = Math.max(maxDropRate, dropRate);

        if (dropRate >= 10) criticalCount++;
        else if (dropRate >= 5) warningCount++;
      }
    });

    return {
      avgDropRate: totalDropRate / afterEventData.length,
      maxDropRate,
      warningCount,
      criticalCount
    };
  }, [currentData]);

  // 이상 감지 이벤트 생성
  useEffect(() => {
    const newAnomalies: AnomalyEvent[] = [];

    if (analysisResult.avgDropRate >= 10) {
      newAnomalies.push({
        type: 'critical',
        message: '현장조사 필요: 10% 이상 지속적 계량 감소 감지',
        dropRate: analysisResult.avgDropRate,
        timestamp: new Date().toLocaleTimeString('ko-KR')
      });
      setShowModal(true);
    } else if (analysisResult.avgDropRate >= 5) {
      newAnomalies.push({
        type: 'warning',
        message: '과소계량 의심: 5% 이상 계량 감소 감지',
        dropRate: analysisResult.avgDropRate,
        timestamp: new Date().toLocaleTimeString('ko-KR')
      });
    }

    setAnomalies(newAnomalies);
  }, [analysisResult]);

  // 통계 계산
  const stats = useMemo(() => {
    const afterEventData = currentData.filter(d => d.isAfterEvent);
    const totalActual = afterEventData.reduce((sum, d) => sum + d.actual, 0);
    const totalPredicted = afterEventData.reduce((sum, d) => sum + d.predicted, 0);

    return {
      dailyUsage: Math.round(totalActual / 7),
      predictedUsage: Math.round(totalPredicted / 7),
      detectedEvents: analysisResult.criticalCount + analysisResult.warningCount,
      successRate: eventType !== 'none' ? 94.7 : 0
    };
  }, [currentData, analysisResult, eventType]);

  // 버튼 핸들러
  const handleVoltageLoss = useCallback(() => {
    setEventType('voltage_loss');
  }, []);

  const handleCurrentError = useCallback(() => {
    setEventType('current_error');
  }, []);

  const handleNormalRestore = useCallback(() => {
    setEventType('none');
    setShowModal(false);
    setAnomalies([]);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* 헤더 */}
      <header className="bg-gradient-to-r from-kepco-navy-600 to-kepco-blue-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-white/10 rounded-xl">
                <Zap className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">AI 활용 과소계량 적출 시스템</h1>
                <p className="text-blue-100 text-sm mt-1">배전 분야 AMI 이상 감지 시뮬레이션 대시보드</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <span className="px-4 py-2 bg-white/10 rounded-lg text-sm">
                시뮬레이션 모드
              </span>
              <div className={`flex items-center space-x-2 px-4 py-2 rounded-lg ${
                eventType === 'none'
                  ? 'bg-emerald-500'
                  : eventType === 'voltage_loss'
                    ? 'bg-amber-500'
                    : 'bg-red-500'
              }`}>
                <Activity className="w-4 h-4" />
                <span className="text-sm font-medium">
                  {eventType === 'none' && '정상 운영'}
                  {eventType === 'voltage_loss' && '전압 결상 감지'}
                  {eventType === 'current_error' && '전류 오결선 감지'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        {/* 경고 배너 */}
        {anomalies.length > 0 && (
          <div className={`rounded-xl p-4 flex items-center justify-between ${
            anomalies[0].type === 'critical'
              ? 'bg-red-50 border-2 border-red-300 animate-pulse-warning'
              : 'bg-amber-50 border-2 border-amber-300'
          }`}>
            <div className="flex items-center space-x-4">
              <AlertTriangle className={`w-8 h-8 ${
                anomalies[0].type === 'critical' ? 'text-red-600' : 'text-amber-600'
              }`} />
              <div>
                <p className={`font-bold ${
                  anomalies[0].type === 'critical' ? 'text-red-800' : 'text-amber-800'
                }`}>
                  {anomalies[0].message}
                </p>
                <p className="text-sm text-slate-600">
                  평균 하락률: {analysisResult.avgDropRate.toFixed(1)}% |
                  최대 하락률: {analysisResult.maxDropRate.toFixed(1)}% |
                  감지 시각: {anomalies[0].timestamp}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowModal(true)}
              className="px-4 py-2 bg-kepco-blue-600 text-white rounded-lg hover:bg-kepco-blue-700 transition"
            >
              상세 보기
            </button>
          </div>
        )}

        {/* 상태 요약 카드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="stat-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-slate-500 text-sm font-medium">전일 평균 사용량</span>
              <Activity className="w-5 h-5 text-kepco-blue-500" />
            </div>
            <p className="text-3xl font-bold text-slate-800">{stats.dailyUsage.toLocaleString()}</p>
            <p className="text-sm text-slate-500 mt-1">kWh/일</p>
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-slate-500 text-sm font-medium">AI 예측 사용량</span>
              <TrendingDown className="w-5 h-5 text-kepco-blue-500" />
            </div>
            <p className="text-3xl font-bold text-slate-800">{stats.predictedUsage.toLocaleString()}</p>
            <p className="text-sm text-slate-500 mt-1">kWh/일</p>
            {stats.dailyUsage < stats.predictedUsage && (
              <p className="text-sm text-red-500 mt-1">
                ▼ {((1 - stats.dailyUsage / stats.predictedUsage) * 100).toFixed(1)}% 감소
              </p>
            )}
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-slate-500 text-sm font-medium">감지된 이상 이벤트</span>
              <AlertCircle className={`w-5 h-5 ${
                stats.detectedEvents > 0 ? 'text-red-500' : 'text-emerald-500'
              }`} />
            </div>
            <p className={`text-3xl font-bold ${
              stats.detectedEvents > 0 ? 'text-red-600' : 'text-emerald-600'
            }`}>
              {stats.detectedEvents}
            </p>
            <p className="text-sm text-slate-500 mt-1">건</p>
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-slate-500 text-sm font-medium">AI 적출 성공률</span>
              <CheckCircle className="w-5 h-5 text-emerald-500" />
            </div>
            <p className="text-3xl font-bold text-emerald-600">{stats.successRate.toFixed(1)}</p>
            <p className="text-sm text-slate-500 mt-1">%</p>
          </div>
        </div>

        {/* 인터랙티브 컨트롤 */}
        <div className="card">
          <div className="flex items-center space-x-3 mb-6">
            <Settings className="w-6 h-6 text-kepco-navy-600" />
            <h2 className="text-xl font-bold text-slate-800">이벤트 시뮬레이션 컨트롤</h2>
          </div>
          <p className="text-slate-600 mb-6">
            아래 버튼을 클릭하여 계기용변성기(PT/CT) 이상 상황을 시뮬레이션하고 AI 알고리즘의 감지 능력을 확인하세요.
          </p>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={handleVoltageLoss}
              className={`btn-warning flex items-center space-x-2 ${
                eventType === 'voltage_loss' ? 'ring-4 ring-amber-300' : ''
              }`}
            >
              <Zap className="w-5 h-5" />
              <span>전압 결상 (PT 이상)</span>
            </button>

            <button
              onClick={handleCurrentError}
              className={`btn-danger flex items-center space-x-2 ${
                eventType === 'current_error' ? 'ring-4 ring-red-300' : ''
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
              <span>전류 오결선 (CT 이상)</span>
            </button>

            <button
              onClick={handleNormalRestore}
              className={`btn-success flex items-center space-x-2 ${
                eventType === 'none' ? 'ring-4 ring-emerald-300' : ''
              }`}
            >
              <CheckCircle className="w-5 h-5" />
              <span>정상 복구</span>
            </button>
          </div>
        </div>

        {/* 메인 차트 */}
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-800">14일간 부하 추이 분석</h2>
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <div className="w-4 h-1 bg-kepco-blue-600 rounded"></div>
                <span className="text-sm text-slate-600">실제 측정값</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-4 h-1 bg-emerald-500 rounded border-dashed border-2 border-emerald-500"></div>
                <span className="text-sm text-slate-600">AI 예측값</span>
              </div>
            </div>
          </div>

          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="timestamp"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  label={{ value: 'kW', angle: -90, position: 'insideLeft', fill: '#64748b' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff'
                  }}
                  formatter={(value: number, name: string) => [
                    `${value.toFixed(1)} kW`,
                    name === 'actual' ? '실제 측정값' : 'AI 예측값'
                  ]}
                  labelFormatter={(label) => `시간: ${label}`}
                />
                <Legend
                  formatter={(value) => value === 'actual' ? '실제 측정값' : 'AI 예측값'}
                />

                {/* 이벤트 발생 시점 표시 */}
                <ReferenceLine
                  x="Day8 00:00"
                  stroke="#ef4444"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  label={{
                    value: '이벤트 발생',
                    position: 'top',
                    fill: '#ef4444',
                    fontSize: 12,
                    fontWeight: 'bold'
                  }}
                />

                {/* 이벤트 발생 후 영역 표시 */}
                <ReferenceArea
                  x1="Day8 00:00"
                  x2="Day14 18:00"
                  fill="#fef2f2"
                  fillOpacity={0.5}
                />

                <Line
                  type="monotone"
                  dataKey="predicted"
                  stroke="#10b981"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  name="predicted"
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  stroke="#0052cc"
                  strokeWidth={2}
                  dot={false}
                  name="actual"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-6 p-4 bg-slate-50 rounded-lg">
            <p className="text-sm text-slate-600">
              <strong>차트 설명:</strong> 파란 실선은 실제 측정된 전력 사용량, 녹색 점선은 AI가 과거 7일 패턴을 학습하여 예측한 값입니다.
              빨간 수직선은 이벤트(PT/CT 이상) 발생 시점이며, 이후 구간에서 실측값과 예측값의 차이가 과소계량을 나타냅니다.
            </p>
          </div>
        </div>

        {/* 분석 결과 및 가이드 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 분석 결과 */}
          <div className="card">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center space-x-2">
              <ClipboardCheck className="w-6 h-6 text-kepco-blue-600" />
              <span>AI 분석 결과</span>
            </h2>

            <div className="space-y-4">
              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-lg">
                <span className="text-slate-600">평균 하락률</span>
                <span className={`text-2xl font-bold ${
                  analysisResult.avgDropRate >= 10 ? 'text-red-600' :
                  analysisResult.avgDropRate >= 5 ? 'text-amber-600' : 'text-emerald-600'
                }`}>
                  {analysisResult.avgDropRate.toFixed(1)}%
                </span>
              </div>

              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-lg">
                <span className="text-slate-600">최대 하락률</span>
                <span className={`text-2xl font-bold ${
                  analysisResult.maxDropRate >= 10 ? 'text-red-600' :
                  analysisResult.maxDropRate >= 5 ? 'text-amber-600' : 'text-emerald-600'
                }`}>
                  {analysisResult.maxDropRate.toFixed(1)}%
                </span>
              </div>

              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-lg">
                <span className="text-slate-600">경고 발생 횟수</span>
                <span className="text-2xl font-bold text-amber-600">
                  {analysisResult.warningCount}회
                </span>
              </div>

              <div className="flex justify-between items-center p-4 bg-slate-50 rounded-lg">
                <span className="text-slate-600">현장조사 요청 횟수</span>
                <span className="text-2xl font-bold text-red-600">
                  {analysisResult.criticalCount}회
                </span>
              </div>

              {/* 판정 결과 */}
              <div className={`p-4 rounded-lg border-2 ${
                analysisResult.avgDropRate >= 10
                  ? 'bg-red-50 border-red-300'
                  : analysisResult.avgDropRate >= 5
                    ? 'bg-amber-50 border-amber-300'
                    : 'bg-emerald-50 border-emerald-300'
              }`}>
                <p className="font-bold text-lg">
                  {analysisResult.avgDropRate >= 10 && '⚠️ 현장조사 요청 대상'}
                  {analysisResult.avgDropRate >= 5 && analysisResult.avgDropRate < 10 && '⚡ 과소계량 의심 (경고)'}
                  {analysisResult.avgDropRate < 5 && '✅ 정상 범위'}
                </p>
                <p className="text-sm text-slate-600 mt-2">
                  {analysisResult.avgDropRate >= 10 && '예측치 대비 10% 이상 감소가 지속적으로 감지되었습니다. 즉시 현장조사가 필요합니다.'}
                  {analysisResult.avgDropRate >= 5 && analysisResult.avgDropRate < 10 && '예측치 대비 5% 이상 감소가 감지되었습니다. 지속적인 모니터링이 필요합니다.'}
                  {analysisResult.avgDropRate < 5 && '측정값이 예측 범위 내에 있습니다. 정상 운영 중입니다.'}
                </p>
              </div>
            </div>
          </div>

          {/* 현장조사 가이드 */}
          <div className="card">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center space-x-2">
              <Settings className="w-6 h-6 text-kepco-blue-600" />
              <span>현장조사 가이드</span>
            </h2>

            <div className="space-y-4">
              <div className="p-4 bg-kepco-blue-50 rounded-lg border border-kepco-blue-200">
                <h3 className="font-bold text-kepco-navy-700 mb-3">
                  고압고객 계기용변성기 이상유무 확인방법
                </h3>
                <p className="text-sm text-slate-700 mb-4">
                  1S, 2S, 3S 공통 묶음 측정 방식을 적용하여 PT/CT 이상을 진단합니다.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 bg-slate-50 rounded-lg">
                  <h4 className="font-semibold text-slate-800 mb-2">1. PT (계기용변압기) 점검</h4>
                  <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
                    <li>1차측, 2차측 전압 측정 및 비교</li>
                    <li>상간 전압 불평형 확인</li>
                    <li>결상 여부 점검 (1S-2S, 2S-3S, 3S-1S)</li>
                  </ul>
                </div>

                <div className="p-4 bg-slate-50 rounded-lg">
                  <h4 className="font-semibold text-slate-800 mb-2">2. CT (계기용변류기) 점검</h4>
                  <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
                    <li>각 상별 전류 측정 및 비교</li>
                    <li>2차측 개방 여부 확인</li>
                    <li>결선 상태 점검 (극성, 상순서)</li>
                  </ul>
                </div>

                <div className="p-4 bg-slate-50 rounded-lg">
                  <h4 className="font-semibold text-slate-800 mb-2">3. 종합 점검 사항</h4>
                  <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
                    <li>1S, 2S, 3S 공통 묶음 측정으로 전체 결선 확인</li>
                    <li>계기 정밀도 및 오차율 검증</li>
                    <li>배선 및 단자 접속 상태 점검</li>
                  </ul>
                </div>
              </div>

              <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                <p className="text-sm text-amber-800">
                  <strong>참고:</strong> 현장조사 시 반드시 전기안전 수칙을 준수하고,
                  필요시 정전 작업을 진행하시기 바랍니다.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 판정 기준 안내 */}
        <div className="card">
          <h2 className="text-xl font-bold text-slate-800 mb-6">AI 판정 기준</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-4 bg-emerald-50 rounded-lg border-2 border-emerald-200">
              <div className="flex items-center space-x-3 mb-3">
                <CheckCircle className="w-8 h-8 text-emerald-600" />
                <span className="font-bold text-emerald-800">정상</span>
              </div>
              <p className="text-sm text-slate-600">
                예측치 대비 실제치 5% 미만 변동
              </p>
              <p className="text-xs text-slate-500 mt-2">
                정상적인 운영 범위 내 변동
              </p>
            </div>

            <div className="p-4 bg-amber-50 rounded-lg border-2 border-amber-200">
              <div className="flex items-center space-x-3 mb-3">
                <AlertTriangle className="w-8 h-8 text-amber-600" />
                <span className="font-bold text-amber-800">경고</span>
              </div>
              <p className="text-sm text-slate-600">
                예측치 대비 실제치 5% 이상 감소
              </p>
              <p className="text-xs text-slate-500 mt-2">
                과소계량 의심 알림 발생
              </p>
            </div>

            <div className="p-4 bg-red-50 rounded-lg border-2 border-red-200">
              <div className="flex items-center space-x-3 mb-3">
                <AlertCircle className="w-8 h-8 text-red-600" />
                <span className="font-bold text-red-800">위험</span>
              </div>
              <p className="text-sm text-slate-600">
                예측치 대비 실제치 10% 이상 감소
              </p>
              <p className="text-xs text-slate-500 mt-2">
                현장조사 요청 팝업 발생
              </p>
            </div>
          </div>
        </div>

        {/* 푸터 */}
        <footer className="text-center py-6 text-slate-500 text-sm border-t border-slate-200">
          <p>출처: AI 활용 과소계량 적출 시뮬레이션</p>
          <p className="mt-1">본 대시보드는 교육 및 시뮬레이션 목적으로 제작되었습니다.</p>
        </footer>
      </main>

      {/* 현장조사 요청 모달 */}
      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="bg-red-600 text-white p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <AlertCircle className="w-8 h-8" />
                  <h3 className="text-xl font-bold">현장조사 요청</h3>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-red-700 rounded-lg transition">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 bg-red-50 rounded-lg">
                <p className="font-bold text-red-800 text-lg">
                  과소계량 감지 - 현장조사 필요
                </p>
                <p className="text-red-700 mt-2">
                  예측치 대비 {analysisResult.avgDropRate.toFixed(1)}% 감소가 지속적으로 감지되었습니다.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-600">감지된 이상 유형</span>
                  <span className="font-semibold">
                    {eventType === 'voltage_loss' && 'PT 이상 (전압 결상)'}
                    {eventType === 'current_error' && 'CT 이상 (전류 오결선)'}
                  </span>
                </div>
                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-600">평균 하락률</span>
                  <span className="font-semibold text-red-600">{analysisResult.avgDropRate.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-600">최대 하락률</span>
                  <span className="font-semibold text-red-600">{analysisResult.maxDropRate.toFixed(1)}%</span>
                </div>
              </div>

              <div className="p-4 bg-kepco-blue-50 rounded-lg border border-kepco-blue-200">
                <p className="text-sm text-kepco-navy-700">
                  <strong>영업정보시스템 연동:</strong> 현장조사 요청이 자동으로
                  영업정보시스템에 전송됩니다. 담당 직원에게 알림이 발송됩니다.
                </p>
              </div>

              <div className="flex space-x-4">
                <button
                  onClick={() => {
                    alert('영업정보시스템에 현장조사 요청이 전송되었습니다.');
                    setShowModal(false);
                  }}
                  className="flex-1 btn-primary"
                >
                  현장조사 요청 전송
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-6 py-3 border-2 border-slate-300 rounded-lg hover:bg-slate-50 transition"
                >
                  나중에 처리
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AMIDashboard;
