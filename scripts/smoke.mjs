/** Browser smoke test for a running local, disposable Sweety stack.
 * Install Playwright Chromium (`npx playwright install chromium`), or set CHROMIUM_PATH.
 * Creates a synthetic account and modifies only its own readings. Never use on production.
 */
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const url=process.env.SMOKE_BASE_URL||'http://127.0.0.1:5173';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const screenshots=new URL('../docs/screenshots/',import.meta.url);await mkdir(screenshots,{recursive:true});
const shot=async(name,fullPage=false)=>page.screenshot({path:new URL(name,screenshots).pathname,fullPage,animations:'disabled'});
try{
 await page.goto(url);await page.getByRole('heading',{name:'Welcome back.'}).waitFor();await shot('01-login.png');
 await page.getByRole('button',{name:'Create an account'}).click();
 await page.getByLabel('Your name').fill('Smoke Patient');const email=`smoke-${Date.now()}@example.test`;
 await page.getByLabel('Email address').fill(email);await page.getByLabel('Password').fill('TestPassword123!');await page.getByRole('button',{name:'Create account'}).click();
 await page.getByRole('heading',{name:'Hello, Smoke.'}).waitFor();await page.getByRole('heading',{name:'No readings for this period'}).waitFor();
 await shot('02-empty-state.png');
 await page.getByRole('button',{name:'Add reading'}).click();await page.getByRole('alert').filter({hasText:'Please enter a glucose value.'}).waitFor();
 await page.getByLabel('Blood glucose').fill('112');await page.getByRole('button',{name:'Add reading'}).click();await page.getByRole('status').filter({hasText:'Reading added.'}).waitFor();await page.getByRole('heading',{name:'Daily readings'}).waitFor();
 await page.getByLabel('Blood glucose').fill('120');await page.getByRole('button',{name:'Add reading'}).click();await page.getByRole('alert').filter({hasText:/already have a Morning/}).waitFor();
 await page.getByRole('button',{name:/Edit Morning/}).first().click();await page.waitForFunction(()=>document.querySelector('#entry-value')?.value==='112');
 await page.getByLabel('Blood glucose').fill('114');await page.getByRole('button',{name:'Save changes'}).click();await page.getByRole('status').filter({hasText:'Reading updated.'}).waitFor();
 await page.getByRole('button',{name:/Delete Morning/}).first().click();await page.getByRole('dialog').getByRole('button',{name:'Delete reading'}).click();await page.getByRole('status').filter({hasText:'Reading deleted.'}).waitFor();await page.getByRole('heading',{name:'No readings for this period'}).waitFor();
 await page.getByRole('button',{name:'Log out'}).click();await page.getByRole('heading',{name:'Welcome back.'}).waitFor();
 // Login seeded demo for visual evidence of reports, all synthetic readings.
 await page.getByLabel('Email address').fill('demo@sweety.example');await page.getByLabel('Password').fill(process.env.DEMO_PASSWORD||'SweetyDemo123!');await page.getByRole('button',{name:'Log in'}).click();await page.getByRole('heading',{name:'Hello, Demo.'}).waitFor();
 await page.getByRole('heading',{name:'Daily readings'}).waitFor();assert.equal(await page.getByText('4 / 4',{exact:true}).count(),1);await shot('03-daily-dashboard.png',true);
 await page.getByRole('button',{name:'Month-to-date'}).click();await page.getByRole('img',{name:'Line chart of recorded daily glucose averages'}).waitFor();await shot('04-month-to-date.png',true);
 await page.getByRole('button',{name:'Previous month'}).click();await page.getByRole('img',{name:'Line chart of recorded daily glucose averages'}).waitFor();await page.waitForFunction(()=>document.querySelector('.tabs button.active')?.textContent==='Previous month'&&document.querySelector('.range small')?.textContent==='10 readings');await shot('05-previous-month.png',true);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Daily',exact:true}).click();await page.getByRole('heading',{name:'Daily readings'}).waitFor();await shot('06-mobile.png',true);
 assert.deepEqual(errors,[]);console.log('Browser smoke passed: registration, login, empty state, validation, duplicate rejection, CRUD, three reports, responsive screenshots; no page errors.');
}finally{await browser.close();}
