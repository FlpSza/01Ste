import express from 'express';
import cors from 'cors';
import { google } from 'googleapis';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configuração do Google Sheets
const auth = new google.auth.GoogleAuth({
  credentials: {
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
    private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});

const sheets = google.sheets({ version: 'v4', auth });

// ID da planilha do Google Sheets
const SPREADSHEET_ID = '1Ik_TMTYVazYa5cWqUDtw-tBXO_0xCmdtDYruJMUkIOg';

// Rota para buscar dados da planilha
app.get('/api/responses', async (req, res) => {
  try {
    const range = 'Respostas ao formulário 1!A:F'; // Ajuste conforme necessário
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: range,
    });

    const rows = response.data.values;
    
    if (!rows || rows.length === 0) {
      return res.json({ responses: [] });
    }

    // Processar os dados
    const headers = rows[0];
    const responses = rows.slice(1).map((row, index) => {
      const response = {};
      headers.forEach((header, i) => {
        response[header] = row[i] || '';
      });
      return {
        id: index + 1,
        ...response
      };
    }).filter(response => response['Carimbo de data/hora']); // Filtrar linhas vazias

    res.json({ responses });
  } catch (error) {
    console.error('Erro ao buscar dados:', error);
    res.status(500).json({ error: 'Erro ao buscar dados da planilha' });
  }
});

// Rota para estatísticas
app.get('/api/stats', async (req, res) => {
  try {
    const range = 'Respostas ao formulário 1!A:F';
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: range,
    });

    const rows = response.data.values;
    
    if (!rows || rows.length === 0) {
      return res.json({ 
        totalResponses: 0,
        confirmedPresence: 0,
        withChildren: 0,
        totalPeople: 0
      });
    }

    const responses = rows.slice(1).filter(row => row[0]); // Filtrar linhas vazias
    
    const stats = {
      totalResponses: responses.length,
      confirmedPresence: responses.filter(row => 
        row[2] && row[2].toLowerCase().includes('sim')
      ).length,
      withChildren: responses.filter(row => 
        row[4] && row[4].toLowerCase() !== 'nenhuma' && row[4].trim() !== ''
      ).length,
      totalPeople: responses.reduce((total, row) => {
        let count = 1; // A pessoa principal
        if (row[3] && row[3].toLowerCase() !== 'sozinha') {
          count += 1; // Pessoa acompanhante
        }
        if (row[4] && row[4].toLowerCase() !== 'nenhuma' && row[4].trim() !== '') {
          count += 1; // Criança
        }
        return total + count;
      }, 0)
    };

    res.json(stats);
  } catch (error) {
    console.error('Erro ao buscar estatísticas:', error);
    res.status(500).json({ error: 'Erro ao buscar estatísticas' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
