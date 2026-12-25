import React from 'react';
import {describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import ReadingForm from './ReadingForm.jsx';
const props={selectedDate:'2026-10-15',today:'2026-10-15',editing:null,busy:false,serverError:'',onCancel:vi.fn()};
describe('ReadingForm',()=>{
 it('shows required and numeric validation errors without calling API',()=>{
   const onSave=vi.fn();render(<ReadingForm {...props} onSave={onSave}/>);
   fireEvent.click(screen.getByRole('button',{name:/add reading/i}));expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
   for(const invalid of ['39','601','100.2']){fireEvent.change(screen.getByLabelText('Blood glucose'),{target:{value:invalid}});fireEvent.click(screen.getByRole('button',{name:/add reading/i}));expect(screen.getByRole('alert')).toHaveTextContent('whole number');}
   expect(onSave).not.toHaveBeenCalled();
 });
 it('submits numeric reading and shows future-date error',async()=>{
   const onSave=vi.fn().mockResolvedValue(true);render(<ReadingForm {...props} onSave={onSave}/>);
   fireEvent.change(screen.getByLabelText('Blood glucose'),{target:{value:'112'}});fireEvent.change(screen.getByLabelText('Reading date'),{target:{value:'2026-10-16'}});fireEvent.click(screen.getByRole('button',{name:/add reading/i}));expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
   fireEvent.change(screen.getByLabelText('Reading date'),{target:{value:'2026-10-15'}});fireEvent.change(screen.getByLabelText('Time slot'),{target:{value:'lunch'}});fireEvent.click(screen.getByRole('button',{name:/add reading/i}));await waitFor(()=>expect(onSave).toHaveBeenCalledWith({date:'2026-10-15',slot:'lunch',value:112},undefined));
 });
 it('prefills edited reading and surfaces server validation messages',async()=>{const onSave=vi.fn().mockResolvedValue(true);render(<ReadingForm {...props} onSave={onSave} editing={{id:'5',date:'2026-10-14',slot:'dinner',value:132}} serverError="You already have an After dinner reading for this date."/>);expect(screen.getByLabelText('Blood glucose')).toHaveValue(132);expect(screen.getByRole('alert')).toHaveTextContent('already have');fireEvent.change(screen.getByLabelText('Blood glucose'),{target:{value:'145'}});fireEvent.click(screen.getByRole('button',{name:/save changes/i}));await waitFor(()=>expect(onSave).toHaveBeenCalledWith({date:'2026-10-14',slot:'dinner',value:145},'5'));});
});
