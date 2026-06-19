'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Papa from 'papaparse';
import dynamic from 'next/dynamic';
import { ApexOptions } from 'apexcharts';

const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });

interface IncomeData {
  year: number;
  province: string;
  soc_eco_class2: string;
  value: number;
}

interface ExtendedStats {
  provincesCount: number;
  maxIncome: string;
  minIncome: string;
  avgIncome: string;
  topClass: string;
  year: string;
  totalRecords: number;
  growthRate: string;
}

export default function Dashboard() {
  const [darkMode, setDarkMode] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [rawData, setRawData] = useState<IncomeData[]>([]);
  
  const [filterClass, setFilterClass] = useState<string[]>([]);
  const [filterProvince, setFilterProvince] = useState<string>('');
  const [minIncomeFilter, setMinIncomeFilter] = useState<string>('');
  const [maxIncomeFilter, setMaxIncomeFilter] = useState<string>('');
  
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [availableProvinces, setAvailableProvinces] = useState<string[]>([]);
  
  const [displayStats, setDisplayStats] = useState<ExtendedStats>({ 
    provincesCount: 0, 
    maxIncome: "0", 
    minIncome: "0",
    avgIncome: "0",
    topClass: "-", 
    year: "-",
    totalRecords: 0,
    growthRate: "0%"
  });
  
  const [pieSeries, setPieSeries] = useState<number[]>([]);
  const [pieLabels, setPieLabels] = useState<string[]>([]);
  
  const [topProvSeries, setTopProvSeries] = useState<{name: string, data: number[]}[]>([]);
  const [topProvCategories, setTopProvCategories] = useState<string[]>([]);
  
  const [botProvSeries, setBotProvSeries] = useState<{name: string, data: number[]}[]>([]);
  const [botProvCategories, setBotProvCategories] = useState<string[]>([]);

  const [topClassSeries, setTopClassSeries] = useState<{name: string, data: {x: string, y: number}[]}[]>([]);
  const [botClassSeries, setBotClassSeries] = useState<{name: string, data: {x: string, y: number}[]}[]>([]);

  const [animatedStats, setAnimatedStats] = useState({
    provincesCount: 0,
    maxIncome: 0
  });

  const animationTimeouts = useRef<NodeJS.Timeout[]>([]);

  const processDashboard = useCallback((
    dashboardData: IncomeData[], 
    cls: string[] = [], 
    prov: string = '',
    minInc: string = '',
    maxInc: string = ''
  ) => {
    let validData = dashboardData;
    
    if (cls.length > 0) {
      validData = validData.filter(d => cls.includes(d.soc_eco_class2));
    }
    if (prov) {
      validData = validData.filter(d => d.province === prov);
    }
    if (minInc !== '') {
      validData = validData.filter(d => d.value >= Number(minInc));
    }
    if (maxInc !== '') {
      validData = validData.filter(d => d.value <= Number(maxInc));
    }

    const provinces = [...new Set(validData.map(d => d.province))];
    const incomeValues = validData.map(d => Number(d.value) || 0);
    
    const maxIncome = incomeValues.length > 0 ? incomeValues.reduce((a, b) => Math.max(a, b), incomeValues[0]) : 0;
    const minIncome = incomeValues.length > 0 ? incomeValues.reduce((a, b) => Math.min(a, b), incomeValues[0]) : 0;
    const avgIncome = incomeValues.length > 0 ? Math.round(incomeValues.reduce((a, b) => a + b, 0) / incomeValues.length) : 0;
    const year = validData.length > 0 ? validData[0].year.toString() : '-';

    const classIncomes: Record<string, {total: number, count: number}> = {};
    const provIncomes: Record<string, {total: number, count: number}> = {};

    validData.forEach(d => {
      const clsName = d.soc_eco_class2;
      const provName = d.province;

      if (clsName) {
        if (!classIncomes[clsName]) classIncomes[clsName] = { total: 0, count: 0 };
        classIncomes[clsName].total += Number(d.value) || 0;
        classIncomes[clsName].count += 1;
      }
      
      if (provName) {
        if (!provIncomes[provName]) provIncomes[provName] = { total: 0, count: 0 };
        provIncomes[provName].total += Number(d.value) || 0;
        provIncomes[provName].count += 1;
      }
    });

    const avgClass = Object.entries(classIncomes).map(([name, v]) => ({ name, avg: v.count > 0 ? Math.round(v.total / v.count) : 0 }));
    const avgProv = Object.entries(provIncomes).map(([name, v]) => ({ name, avg: v.count > 0 ? Math.round(v.total / v.count) : 0 }));

    avgClass.sort((a, b) => b.avg - a.avg);
    avgProv.sort((a, b) => b.avg - a.avg);

    const topClassAvg = avgClass.length > 0 ? avgClass[0].avg : 0;
    const botClassAvg = avgClass.length > 0 ? avgClass[avgClass.length - 1].avg : 0;
    const growthRate = avgIncome > 0
      ? (((topClassAvg - botClassAvg) / avgIncome) * 100).toFixed(1)
      : "0.0";

    setDisplayStats({
      provincesCount: provinces.length,
      maxIncome: maxIncome.toLocaleString(),
      minIncome: minIncome.toLocaleString(),
      avgIncome: avgIncome.toLocaleString(),
      topClass: avgClass.length > 0 ? avgClass[0].name : "-",
      year: year,
      totalRecords: validData.length,
      growthRate: growthRate + '%'
    });

    animationTimeouts.current.forEach(clearTimeout);
    animationTimeouts.current = [];

    const duration = 1000;
    const steps = 30;
    const stepDuration = duration / steps;
    
    for (let i = 1; i <= steps; i++) {
      const timer = setTimeout(() => {
        setAnimatedStats({
          provincesCount: Math.floor((provinces.length / steps) * i),
          maxIncome: Math.floor((maxIncome / steps) * i)
        });
      }, stepDuration * i);
      animationTimeouts.current.push(timer);
    }

    setPieLabels(avgClass.map(d => d.name));
    setPieSeries(avgClass.map(d => d.avg));

    const top5Prov = avgProv.slice(0, 5);
    setTopProvCategories(top5Prov.map(d => d.name));
    setTopProvSeries([{ name: 'รายได้เฉลี่ย (บาท)', data: top5Prov.map(d => d.avg) }]);

    const bot5Prov = [...avgProv].sort((a, b) => a.avg - b.avg).slice(0, 5);
    setBotProvCategories(bot5Prov.map(d => d.name));
    setBotProvSeries([{ name: 'รายได้เฉลี่ย (บาท)', data: bot5Prov.map(d => d.avg) }]);

    const top5Class = avgClass.slice(0, 5);
    setTopClassSeries([{ name: 'รายได้เฉลี่ย (บาท)', data: top5Class.map(d => ({ x: d.name, y: d.avg })) }]);

    const bot5Class = [...avgClass].sort((a, b) => a.avg - b.avg).slice(0, 5);
    setBotClassSeries([{ name: 'รายได้เฉลี่ย (บาท)', data: bot5Class.map(d => ({ x: d.name, y: d.avg })) }]);
  }, []);

  const loadData = useCallback((isInitialLoad: boolean) => {
    fetch('/data.csv')
      .then(res => {
        if (!res.ok) throw new Error("Network response was not ok");
        return res.text();
      })
      .then(csvText => {
        Papa.parse<IncomeData>(csvText, {
          header: true,
          dynamicTyping: true,
          skipEmptyLines: true,
          complete: (results) => {
            const data = results.data.filter(d => d.province && d.soc_eco_class2);
            setRawData(data);

            if (isInitialLoad) {
              const classes = [...new Set(data.map(d => d.soc_eco_class2))].sort((a, b) => a.localeCompare(b, 'th'));
              const provinces = [...new Set(data.map(d => d.province))].sort((a, b) => a.localeCompare(b, 'th'));
              setAvailableClasses(classes);
              setAvailableProvinces(provinces);
            }

            processDashboard(data);
            setDataLoaded(true);
            setLastUpdated(new Date().toLocaleTimeString('th-TH'));
          }
        });
      })
      .catch(err => {
        console.error(err);
        setError("ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
        setDataLoaded(true);
      });
  }, [processDashboard]);

  useEffect(() => {
    loadData(true);

    return () => {
      if (animationTimeouts.current) {
        animationTimeouts.current.forEach(clearTimeout);
      }
    };
  }, [loadData]);

  const handleRefresh = () => {
    setDataLoaded(false);
    setLastUpdated('');
    setFilterClass([]);
    setFilterProvince('');
    setMinIncomeFilter('');
    setMaxIncomeFilter('');
    setError(null);
    loadData(false);
  };

  const handleClassToggle = (cls: string) => {
    const newFilterClass = filterClass.includes(cls) 
      ? filterClass.filter(item => item !== cls) 
      : [...filterClass, cls];
    
    setFilterClass(newFilterClass);
    processDashboard(rawData, newFilterClass, filterProvince, minIncomeFilter, maxIncomeFilter);
  };

  const pieOptions: ApexOptions = {
    labels: pieLabels,
    chart: { type: 'donut', fontFamily: "'Prompt', sans-serif" },
    colors: ['#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#10b981', '#14b8a6', '#0ea5e9', '#6366f1'],
    dataLabels: { enabled: true, formatter: (val: number) => val.toFixed(1) + "%" },
    tooltip: { y: { formatter: (val) => val.toLocaleString() + " บาท" } },
    legend: { position: 'right', offsetY: 0, height: 300 },
    responsive: [{ breakpoint: 992, options: { chart: { height: 450 }, legend: { position: 'bottom' } } }],
    theme: { mode: darkMode ? 'dark' : 'light' }
  };

  const barProvOptions: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: "'Prompt', sans-serif" },
    colors: ['#3b82f6'],
    plotOptions: { bar: { distributed: false, borderRadius: 4, horizontal: false, columnWidth: '45%' } },
    dataLabels: { enabled: false },
    legend: { show: false },
    xaxis: { categories: topProvCategories, labels: { style: { fontFamily: "'Prompt', sans-serif", fontSize: '12px' } } },
    yaxis: { title: { text: "รายได้เฉลี่ย (บาท)" } },
    tooltip: { y: { formatter: (val) => val.toLocaleString() + " บาท" } },
    theme: { mode: darkMode ? 'dark' : 'light' }
  };

  const barBotProvOptions: ApexOptions = {
    ...barProvOptions,
    colors: ['#f43f5e'],
    xaxis: { categories: botProvCategories, labels: { style: { fontFamily: "'Prompt', sans-serif", fontSize: '12px' } } }
  };

  const barClassOptions: ApexOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: "'Prompt', sans-serif" },
    colors: ['#059669', '#10b981', '#34d399', '#6ee7b7', '#a7f3d0'],
    plotOptions: { bar: { distributed: true, borderRadius: 4, horizontal: true } },
    dataLabels: { enabled: false },
    legend: { show: false },
    xaxis: { title: { text: "รายได้เฉลี่ย (บาท)" }, labels: { formatter: (val) => Number(val).toLocaleString() } },
    yaxis: { labels: { style: { fontFamily: "'Prompt', sans-serif", fontSize: '11px' } } },
    tooltip: { y: { formatter: (val) => val.toLocaleString() + " บาท" } },
    theme: { mode: darkMode ? 'dark' : 'light' }
  };

  const barBotClassOptions: ApexOptions = {
    ...barClassOptions,
    colors: ['#9f1239', '#be123c', '#e11d48', '#f43f5e', '#fb7185']
  };

  const hasData = displayStats.totalRecords > 0;

  if (error) {
    return (
      <div className={`grid-container ${darkMode ? 'dark-mode' : ''}`}>
        <header className="header">
          <div className="sidebar-brand">
            <span className="material-icons-outlined">account_balance</span> Income Data
          </div>
        </header>
        <main className="main-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center', padding: '40px', backgroundColor: darkMode ? '#1e293b' : '#fee2e2', borderRadius: '12px' }}>
            <span className="material-icons-outlined" style={{ fontSize: '48px', color: '#ef4444' }}>error_outline</span>
            <p style={{ fontSize: '18px', color: darkMode ? '#f87171' : '#b91c1c', fontWeight: '500', marginTop: '16px' }}>{error}</p>
            <button onClick={handleRefresh} style={{ marginTop: '20px', padding: '10px 24px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>ลองใหม่อีกครั้ง</button>
          </div>
        </main>
      </div>
    );
  }

  if (!dataLoaded) {
    return (
      <div className={`grid-container ${darkMode ? 'dark-mode' : ''}`}>
        <header className="header">
          <div className="sidebar-brand">
            <span className="material-icons-outlined">account_balance</span> Income Data
          </div>
        </header>
        <main className="main-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '20px', animation: 'spin 2s linear infinite' }}>
              <span className="material-icons-outlined" style={{ fontSize: '48px' }}>
                analytics
              </span>
            </div>
            <p style={{ fontSize: '18px', color: '#64748b', fontWeight: '500' }}>Loading dashboard...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={`grid-container ${darkMode ? 'dark-mode' : ''}`}>
      <header className="header">
        <div className="sidebar-brand">
          <span className="material-icons-outlined">account_balance</span> Income Data Dashboard
        </div>
        <div className="header-controls">
          <button className="control-btn" onClick={handleRefresh} title="Refresh data">
            <span className="material-icons-outlined">refresh</span>
          </button>
          <button className="control-btn" onClick={() => setDarkMode(!darkMode)} title="Toggle dark mode">
            <span className="material-icons-outlined">{darkMode ? 'light_mode' : 'dark_mode'}</span>
          </button>
        </div>
      </header>

      <main className="main-container">
        <div className="main-title">
          <div>
            <p className="font-weight-bold">ข้อมูลทรัพยากร : รายได้เฉลี่ยต่อเดือนของครัวเรือน จำแนกตามแหล่งที่มาของรายได้ และสถานะทางเศรษฐสังคมของครัวเรือน</p>
            <p className="update-time">📊 อัปเดตล่าสุด: {lastUpdated}</p>
          </div>
        </div>

        <div className="search-filter-section">
          <div className="filter-row" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            
            <div className="filter-group">
              <label style={{ marginBottom: '10px', display: 'block', fontWeight: 'bold' }}>กลุ่มอาชีพ (เลือกได้หลายข้อ):</label>
              <div 
                className="checkbox-container" 
                style={{ 
                  display: 'flex', 
                  flexWrap: 'wrap', 
                  gap: '15px', 
                  padding: '15px', 
                  border: '1px solid #cbd5e1', 
                  borderRadius: '6px', 
                  backgroundColor: darkMode ? '#334155' : '#f8fafc',
                  maxHeight: '150px',
                  overflowY: 'auto'
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                  <input 
                    type="checkbox" 
                    checked={filterClass.length === 0}
                    onChange={() => {
                      setFilterClass([]);
                      processDashboard(rawData, [], filterProvince, minIncomeFilter, maxIncomeFilter);
                    }} 
                    style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  ทั้งหมด
                </label>
                {availableClasses.map(cls => (
                  <label key={cls} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
                    <input 
                      type="checkbox" 
                      checked={filterClass.includes(cls)}
                      onChange={() => handleClassToggle(cls)} 
                      style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                    />
                    {cls}
                  </label>
                ))}
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
              <div className="filter-group" style={{ flex: 1, minWidth: '250px' }}>
                <label style={{ marginBottom: '10px', display: 'block', fontWeight: 'bold' }}>จังหวัด:</label>
                <select 
                  value={filterProvince} 
                  onChange={(e) => {
                    setFilterProvince(e.target.value);
                    processDashboard(rawData, filterClass, e.target.value, minIncomeFilter, maxIncomeFilter);
                  }} 
                  className="filter-select"
                  style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: darkMode ? '#334155' : '#fff', color: darkMode ? '#fff' : '#000' }}
                >
                  <option value="">ทั้งหมด</option>
                  {availableProvinces.map(prov => (
                    <option key={prov} value={prov}>{prov}</option>
                  ))}
                </select>
              </div>

              <div className="filter-group" style={{ flex: 1, minWidth: '300px' }}>
                <label style={{ marginBottom: '10px', display: 'block', fontWeight: 'bold' }}>ช่วงรายได้ (บาท):</label>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="number"
                    placeholder="ขั้นต่ำ (เช่น 10000)"
                    value={minIncomeFilter}
                    onChange={(e) => {
                      setMinIncomeFilter(e.target.value);
                      processDashboard(rawData, filterClass, filterProvince, e.target.value, maxIncomeFilter);
                    }}
                    style={{ 
                      flex: 1, 
                      padding: '10px', 
                      borderRadius: '6px', 
                      border: '1px solid #cbd5e1',
                      backgroundColor: darkMode ? '#334155' : '#fff', 
                      color: darkMode ? '#fff' : '#000' 
                    }}
                  />
                  <span style={{ fontWeight: 'bold', color: darkMode ? '#cbd5e1' : '#475569' }}>ถึง</span>
                  <input
                    type="number"
                    placeholder="สูงสุด (เช่น 50000)"
                    value={maxIncomeFilter}
                    onChange={(e) => {
                      setMaxIncomeFilter(e.target.value);
                      processDashboard(rawData, filterClass, filterProvince, minIncomeFilter, e.target.value);
                    }}
                    style={{ 
                      flex: 1, 
                      padding: '10px', 
                      borderRadius: '6px', 
                      border: '1px solid #cbd5e1',
                      backgroundColor: darkMode ? '#334155' : '#fff', 
                      color: darkMode ? '#fff' : '#000' 
                    }}
                  />
                </div>
              </div>
            </div>

          </div>
        </div>

        {!hasData ? (
          <div style={{ 
            padding: '60px 20px', 
            textAlign: 'center', 
            backgroundColor: darkMode ? '#1e293b' : '#f8fafc', 
            borderRadius: '12px', 
            marginTop: '20px',
            border: `1px dashed ${darkMode ? '#475569' : '#cbd5e1'}`
          }}>
            <span className="material-icons-outlined" style={{ fontSize: '64px', color: '#94a3b8' }}>
              search_off
            </span>
            <h3 style={{ marginTop: '16px', color: darkMode ? '#f1f5f9' : '#334155', fontSize: '24px' }}>ไม่มีข้อมูลที่ตรงกับเงื่อนไข</h3>
            <p style={{ color: '#64748b', marginTop: '8px', fontSize: '16px' }}>โปรดลองปรับเปลี่ยนกลุ่มอาชีพ, จังหวัด หรือช่วงรายได้เพื่อค้นหาอีกครั้ง</p>
            <button 
              onClick={() => { 
                setFilterClass([]); 
                setFilterProvince(''); 
                setMinIncomeFilter('');
                setMaxIncomeFilter('');
                processDashboard(rawData, [], '', '', '');
              }}
              style={{
                marginTop: '20px',
                padding: '10px 24px',
                backgroundColor: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold'
              }}
            >
              ล้างตัวกรองทั้งหมด
            </button>
          </div>
        ) : (
          <>
            <div className="charts-card full-width-chart" id="pie-chart">
              <p className="chart-title">สัดส่วนรายได้เฉลี่ยรวม จำแนกตามกลุ่มอาชีพ</p>
              <Chart options={pieOptions} series={pieSeries} type="donut" height={380} />
            </div>

            <div className="main-cards">
              <div className="card">
                <div className="card-inner">
                  <p className="text-primary">จำนวนจังหวัด</p>
                  <span className="material-icons-outlined text-blue">map</span>
                </div>
                <span className="text-primary font-weight-bold card-value">{animatedStats.provincesCount}</span>
              </div>
              <div className="card">
                <div className="card-inner">
                  <p className="text-primary">รายได้สูงสุด</p>
                  <span className="material-icons-outlined text-orange">trending_up</span>
                </div>
                <span className="text-primary font-weight-bold card-value">{animatedStats.maxIncome.toLocaleString()}</span>
              </div>
              <div className="card">
                <div className="card-inner">
                  <p className="text-primary">รายได้เฉลี่ย (บาท)</p>
                  <span className="material-icons-outlined text-green">analytics</span> 
                </div>
                <span className="text-primary font-weight-bold card-value">{displayStats.avgIncome}</span>
              </div>
              <div className="card">
                <div className="card-inner">
                  <p className="text-primary">รายได้ต่ำสุด</p>
                  <span className="material-icons-outlined text-red">trending_down</span>
                </div>
                <span className="text-primary font-weight-bold card-value">{displayStats.minIncome}</span>
              </div>
            </div>

            <div className="advanced-stats">
              <div className="stat-box">
                <p className="stat-label">กลุ่มอาชีพรายได้สูงสุด</p>
                <p className="stat-value">{displayStats.topClass}</p>
              </div>
              <div className="stat-box">
                <p className="stat-label">จำนวนข้อมูล</p>
                <p className="stat-value">{displayStats.totalRecords.toLocaleString()}</p>
              </div>
              <div className="stat-box">
                <p className="stat-label">อัตราความแตกต่าง</p>
                <p className="stat-value">{displayStats.growthRate}</p>
              </div>
              <div className="stat-box">
                <p className="stat-label">ปีข้อมูล</p>
                <p className="stat-value">{displayStats.year}</p>
              </div>
            </div>

            <div className="charts">
              <div className="charts-card" id="top-prov-chart">
                <p className="chart-title">จังหวัดรายได้เฉลี่ยสูงสุด</p>
                <Chart options={barProvOptions} series={topProvSeries} type="bar" height={350} />
              </div>
              <div className="charts-card" id="top-class-chart">
                <p className="chart-title">กลุ่มอาชีพรายได้เฉลี่ยสูงสุด</p>
                <Chart options={barClassOptions} series={topClassSeries} type="bar" height={350} />
              </div>
              <div className="charts-card" id="bot-prov-chart">
                <p className="chart-title">จังหวัดรายได้เฉลี่ยต่ำสุด</p>
                <Chart options={barBotProvOptions} series={botProvSeries} type="bar" height={350} />
              </div>
              <div className="charts-card" id="bot-class-chart">
                <p className="chart-title">กลุ่มอาชีพรายได้เฉลี่ยต่ำสุด</p>
                <Chart options={barBotClassOptions} series={botClassSeries} type="bar" height={350} />
              </div>
            </div>
          </>
        )}

        <footer className="footer">
          <p><strong>แหล่งที่มาข้อมูล:</strong> สำนักงานสถิติแห่งชาติ (รายได้เฉลี่ยต่อเดือนของครัวเรือน พ.ศ. 2566)</p>
          <p>© 2569 Socio-Economic Dashboard | พัฒนาโดย: นาย ภีมพัศ ศาตรานนท์</p>
          <a target="_blank" href="https://data.go.th/dataset/os_08_00007" rel="noopener noreferrer">📊 ไฟล์ข้อมูลต้นฉบับ</a>
        </footer>
      </main>
    </div>
  );
}