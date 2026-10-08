import assert from 'node:assert';

process.env.PORT = '3002';
const { server } = await import('./index.js');
const BASE_URL = 'http://localhost:3002';

async function runTests() {
  console.log('--- Starting Notes Search App Tests ---');

  try {
    // Test 1: Fetch all notes
    console.log('Test 1: GET /api/notes (fetch all)');
    const resAll = await fetch(`${BASE_URL}/api/notes`);
    assert.strictEqual(resAll.status, 200);
    const dataAll = await resAll.json();
    assert(Array.isArray(dataAll.notes));
    assert(dataAll.total >= 1);
    console.log(`✓ Fetched ${dataAll.total} notes successfully`);

    // Test 2: Search with keyword matching title or content
    console.log('Test 2: GET /api/notes?q=Express');
    const resSearch = await fetch(`${BASE_URL}/api/notes?q=Express`);
    assert.strictEqual(resSearch.status, 200);
    const dataSearch = await resSearch.json();
    assert(dataSearch.notes.length > 0);
    for (const note of dataSearch.notes) {
      const match = (note.title + note.content + note.category).toLowerCase().includes('express');
      assert(match, `Note ${note.id} should match keyword "express"`);
    }
    console.log(`✓ Found ${dataSearch.notes.length} note(s) matching "Express"`);

    // Test 3: Search with non-matching keyword
    console.log('Test 3: GET /api/notes?q=xyznonexistentterm123');
    const resEmpty = await fetch(`${BASE_URL}/api/notes?q=xyznonexistentterm123`);
    assert.strictEqual(resEmpty.status, 200);
    const dataEmpty = await resEmpty.json();
    assert.strictEqual(dataEmpty.notes.length, 0);
    console.log('✓ Non-matching query returned 0 notes');

    // Test 4: Filter by category
    console.log('Test 4: GET /api/notes?category=Frontend');
    const resCat = await fetch(`${BASE_URL}/api/notes?category=Frontend`);
    assert.strictEqual(resCat.status, 200);
    const dataCat = await resCat.json();
    assert(dataCat.notes.length > 0);
    dataCat.notes.forEach(note => {
      assert.strictEqual(note.category.toLowerCase(), 'frontend');
    });
    console.log(`✓ Found ${dataCat.notes.length} note(s) in category "Frontend"`);

    // Test 5: Distinct categories
    console.log('Test 5: GET /api/categories');
    const resCategories = await fetch(`${BASE_URL}/api/categories`);
    assert.strictEqual(resCategories.status, 200);
    const categories = await resCategories.json();
    assert(Array.isArray(categories));
    assert(categories.includes('Backend'));
    console.log(`✓ Categories returned: ${categories.join(', ')}`);

    // Test 6: Create a new note
    console.log('Test 6: POST /api/notes');
    const newNotePayload = {
      title: 'Automated Test Note',
      content: 'This note was created automatically during verification.',
      category: 'Testing'
    };
    const resCreate = await fetch(`${BASE_URL}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newNotePayload)
    });
    assert.strictEqual(resCreate.status, 201);
    const createdNote = await resCreate.json();
    assert(createdNote.id);
    assert.strictEqual(createdNote.title, newNotePayload.title);
    assert.strictEqual(createdNote.category, 'Testing');
    console.log(`✓ Created note with ID: ${createdNote.id}`);

    // Test 7: Verify search finds the new note
    console.log('Test 7: Search for created note');
    const resSearchNew = await fetch(`${BASE_URL}/api/notes?q=Automated`);
    const dataSearchNew = await resSearchNew.json();
    const foundNew = dataSearchNew.notes.some(n => n.id === createdNote.id);
    assert(foundNew, 'Newly created note should be discoverable via search');
    console.log('✓ Found newly created note via keyword search');

    // Test 8: Update the note
    console.log('Test 8: PUT /api/notes/:id');
    const resUpdate = await fetch(`${BASE_URL}/api/notes/${createdNote.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Automated Test Note - Updated',
        content: 'Updated content body',
        category: 'Testing'
      })
    });
    assert.strictEqual(resUpdate.status, 200);
    const updatedNote = await resUpdate.json();
    assert.strictEqual(updatedNote.title, 'Automated Test Note - Updated');
    console.log('✓ Updated note successfully');

    // Test 9: Delete the test note
    console.log('Test 9: DELETE /api/notes/:id');
    const resDelete = await fetch(`${BASE_URL}/api/notes/${createdNote.id}`, {
      method: 'DELETE'
    });
    assert.strictEqual(resDelete.status, 200);
    console.log('✓ Deleted test note successfully');

    // Test 10: Verify 404 for deleted note
    console.log('Test 10: GET /api/notes/:id (after delete)');
    const resGetDeleted = await fetch(`${BASE_URL}/api/notes/${createdNote.id}`);
    assert.strictEqual(resGetDeleted.status, 404);
    console.log('✓ Verified note no longer exists');

    console.log('\n--- All 10 Tests Passed Successfully! ---');
  } catch (error) {
    console.error('Test failed:', error);
    process.exitCode = 1;
  } finally {
    server.close();
  }
}

runTests();
