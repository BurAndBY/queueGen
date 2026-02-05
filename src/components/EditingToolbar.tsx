import React, { useState } from 'react';
import { useScene } from './SceneProvider';
import { useEditing } from './EditingProvider';
import type { Group, Position } from '../types';

export const EditingToolbar: React.FC = () => {
  const { selectedGroup, updateGroup, layout } = useScene();
  const { isEditing, setIsEditing } = useEditing();
  const [sizeStep, setSizeStep] = useState(20);

  if (!isEditing || !selectedGroup) {
    return null;
  }

  let group: Group | undefined;
  if (selectedGroup.groupType === 'main') {
    group = layout.main;
  } else if (selectedGroup.groupType === 'locked') {
    group = layout.locked;
  } else if (selectedGroup.groupType === 'preparing' && layout.preparing) {
    group = layout.preparing.find(g => g.id === selectedGroup.id);
  }

  if (!group) {
    return null;
  }

  const handleUpdate = (newGroup: Partial<Group>) => {
    if (newGroup.type === 'positions' && group?.type === 'grid') {
      const positions: Position[] = [];
      const { rows, columns } = group;
      for (let i = 0; i < rows * columns; i++) {
        positions.push({
          x: (i % columns) / columns,
          y: Math.floor(i / columns) / rows,
          width: 1 / columns,
          height: 1 / rows,
        });
      }
      newGroup.positions = positions;
    }
    updateGroup(selectedGroup.groupType, selectedGroup.id, newGroup);
  };

  const handleClose = () => {
    if (group?.type === 'positions' && group.positions) {
      for (const pos of group.positions) {
        if (pos.x < 0 || pos.y < 0 || pos.x + pos.width > 1 || pos.y + pos.height > 1) {
          alert('One or more previews are outside the group boundaries.');
          return;
        }
      }
    }
    setIsEditing(false);
  }

  const handleAddPosition = () => {
    if (group.type !== 'positions') return;
    const newPositions = [...(group.positions || []), { x: 0, y: 0, width: 0.2, height: 0.2 }];
    updateGroup(selectedGroup.groupType, selectedGroup.id, { positions: newPositions });
  }

  const handleDeletePosition = (index: number) => {
    if (group.type !== 'positions') return;
    const newPositions = [...(group.positions || [])];
    newPositions.splice(index, 1);
    updateGroup(selectedGroup.groupType, selectedGroup.id, { positions: newPositions });
  }

  const handlePositionChange = (index: number, newPos: Partial<Position>) => {
    if (group.type !== 'positions') return;
    const newPositions = [...(group.positions || [])];
    newPositions[index] = { ...newPositions[index], ...newPos };
    updateGroup(selectedGroup.groupType, selectedGroup.id, { positions: newPositions });
  }

  const resizeGroup = (direction: 'grow' | 'shrink') => {
    if (!group) return;
    const stepValue = Number.isFinite(sizeStep) ? sizeStep : 1;
    const delta = Math.max(1, stepValue);
    const nextWidth = direction === 'grow' ? group.width + delta : Math.max(10, group.width - delta);
    const nextHeight = direction === 'grow' ? group.height + delta : Math.max(10, group.height - delta);
    updateGroup(selectedGroup.groupType, selectedGroup.id, { width: nextWidth, height: nextHeight });
  };

  return (
    <div style={{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', backgroundColor: '#101316', padding: '12px', border: '1px solid #2a2f36', borderRadius: '10px', zIndex: 200, display: 'flex', flexDirection: 'column', gap: '1rem', width: '80%', maxWidth: '800px', color: '#e7e7e7', boxShadow: '0 6px 18px rgba(0,0,0,0.35)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h4 style={{ margin: 0, fontSize: '1rem' }}>Edit Group</h4>
        <button onClick={handleClose}>Close</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <label>
          Type:
          <select value={group.type} onChange={e => handleUpdate({ type: e.target.value as 'grid' | 'positions' })}>
            <option value="grid">Grid</option>
            <option value="positions">Positions</option>
          </select>
        </label>
        {group.type === 'grid' ? (
          <div style={{ display: 'flex', gap: '1rem' }}>
            <label>
              Rows:
              <input
                type="number"
                value={group.rows}
                onChange={e => handleUpdate({ rows: parseInt(e.target.value) })}
                style={{ width: '60px' }}
              />
            </label>
            <label>
              Columns:
              <input
                type="number"
                value={group.columns}
                onChange={e => handleUpdate({ columns: parseInt(e.target.value) })}
                style={{ width: '60px' }}
              />
            </label>
            <label>
              Padding:
              <input
                type="number"
                value={group.padding ?? 0}
                onChange={e => {
                  const nextPadding = parseFloat(e.target.value);
                  handleUpdate({ padding: Number.isFinite(nextPadding) ? nextPadding : 0 });
                }}
                style={{ width: '70px' }}
              />
            </label>
          </div>
        ) : (
          <div>
            <button onClick={handleAddPosition}>Add Position</button>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={!!group.instance_background}
            onChange={(e) => handleUpdate({ instance_background: e.target.checked })}
          />
          Instance Background
        </label>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input
            type="checkbox"
            checked={!!group.cosmetic}
            onChange={(e) => handleUpdate({ cosmetic: e.target.checked })}
          />
          Cosmetic
        </label>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <span style={{ color: '#c7d2e0' }}>Resize:</span>
        <button onClick={() => resizeGroup('shrink')}>Shrink</button>
        <button onClick={() => resizeGroup('grow')}>Grow</button>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          Step
          <input
            type="number"
            value={sizeStep}
            min={1}
            onChange={(e) => {
              const nextStep = parseFloat(e.target.value);
              setSizeStep(Number.isFinite(nextStep) ? nextStep : 1);
            }}
            style={{ width: '70px' }}
          />
        </label>
      </div>
      {group.type === 'positions' && (
        <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '0.5rem', backgroundColor: '#0b0e11', borderRadius: '6px', border: '1px solid #2a2f36' }}>
          {(group.positions || []).map((pos, i) => (
            <div key={i} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span>Pos {i + 1}:</span>
              <input type="number" value={pos.x} step={0.01} onChange={e => handlePositionChange(i, { x: parseFloat(e.target.value) })} style={{ width: '70px' }} />
              <input type="number" value={pos.y} step={0.01} onChange={e => handlePositionChange(i, { y: parseFloat(e.target.value) })} style={{ width: '70px' }} />
              <input type="number" value={pos.width} step={0.01} onChange={e => handlePositionChange(i, { width: parseFloat(e.target.value) })} style={{ width: '70px' }} />
              <input type="number" value={pos.height} step={0.01} onChange={e => handlePositionChange(i, { height: parseFloat(e.target.value) })} style={{ width: '70px' }} />
              <button onClick={() => handleDeletePosition(i)} style={{ width: '26px', height: '26px', borderRadius: '6px', padding: 0 }}>X</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
